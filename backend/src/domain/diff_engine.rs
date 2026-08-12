use crate::models::diff::{
    AggregatedChanges, ArrayMatchInfo, CandidateKeyInfo, DiffKind, DiffNode, DiffStatus,
};
use serde_json::Value;
use std::collections::{HashMap, HashSet};

pub struct DiffEngine;

#[derive(Default, Clone)]
pub struct DiffOptions {
    pub overrides: HashMap<String, String>,
}

impl DiffEngine {
    pub fn compute(a: &Value, b: &Value, options: &DiffOptions) -> DiffNode {
        Self::diff_values("$", a, b, "$", options)
    }

    fn type_of(v: &Value) -> &'static str {
        match v {
            Value::Null => "null",
            Value::Bool(_) => "boolean",
            Value::Number(_) => "number",
            Value::String(_) => "string",
            Value::Array(_) => "array",
            Value::Object(_) => "object",
        }
    }

    fn is_primitive(v: &Value) -> bool {
        !v.is_array() && !v.is_object()
    }

    fn flatten_leaves(v: &Value, prefix: &str, out: &mut HashMap<String, String>) {
        match v {
            Value::Object(map) => {
                if map.is_empty() {
                    out.insert(format!("{}{{}}", prefix), "{}".to_string());
                }
                for (k, val) in map {
                    Self::flatten_leaves(val, &format!("{}.{}", prefix, k), out);
                }
            }
            Value::Array(arr) => {
                if arr.is_empty() {
                    out.insert(format!("{}[]", prefix), "[]".to_string());
                }
                for (i, val) in arr.iter().enumerate() {
                    Self::flatten_leaves(val, &format!("{}[{}]", prefix, i), out);
                }
            }
            _ => {
                out.insert(prefix.to_string(), v.to_string());
            }
        }
    }

    fn similarity_score(a: &Value, b: &Value) -> f64 {
        let mut fa = HashMap::new();
        let mut fb = HashMap::new();
        Self::flatten_leaves(a, "", &mut fa);
        Self::flatten_leaves(b, "", &mut fb);

        if fa.is_empty() && fb.is_empty() {
            return 1.0;
        }
        let mut matches = 0;
        for (k, v) in &fa {
            if fb.get(k) == Some(v) {
                matches += 1;
            }
        }
        (2.0 * matches as f64) / ((fa.len() + fb.len()) as f64)
    }

    fn key_name_bonus(key: &str) -> f64 {
        let k_low = key.to_lowercase();
        match k_low.as_str() {
            "id" | "_id" => 40.0,
            "uuid" | "guid" => 38.0,
            "key" => 30.0,
            "code" | "sku" => 28.0,
            "slug" => 26.0,
            "email" | "username" => 24.0,
            "handle" => 22.0,
            "name" => 20.0,
            "title" => 16.0,
            "label" => 14.0,
            _ => {
                if k_low.ends_with("id") || k_low.ends_with("_id") {
                    34.0
                } else {
                    0.0
                }
            }
        }
    }

    fn candidate_identity_keys(arr_a: &[Value], arr_b: &[Value]) -> Vec<CandidateKeyInfo> {
        let objs_a: Vec<&Value> = arr_a.iter().filter(|v| v.is_object()).collect();
        let objs_b: Vec<&Value> = arr_b.iter().filter(|v| v.is_object()).collect();
        let total_objs = objs_a.len() + objs_b.len();
        if total_objs == 0 {
            return Vec::new();
        }

        let mut key_counts: HashMap<String, usize> = HashMap::new();
        for o in objs_a.iter().chain(objs_b.iter()) {
            if let Some(map) = o.as_object() {
                for k in map.keys() {
                    *key_counts.entry(k.clone()).or_insert(0) += 1;
                }
            }
        }

        let mut scored = Vec::new();
        for (k, count) in key_counts {
            let presence = count as f64 / total_objs as f64;
            if presence < 0.6 {
                continue;
            }

            let all_vals: Vec<&Value> = objs_a
                .iter()
                .chain(objs_b.iter())
                .filter_map(|o| o.get(&k))
                .collect();

            if !all_vals.iter().all(|v| Self::is_primitive(v)) {
                continue;
            }

            let calc_uniqueness = |objs: &[&Value]| -> f64 {
                let vals: Vec<String> = objs.iter().filter_map(|o| o.get(&k)).map(|v| v.to_string()).collect();
                if vals.is_empty() {
                    return 1.0;
                }
                let set: HashSet<&String> = vals.iter().collect();
                set.len() as f64 / vals.len() as f64
            };

            let uniq_a = if objs_a.is_empty() { 1.0 } else { calc_uniqueness(&objs_a) };
            let uniq_b = if objs_b.is_empty() { 1.0 } else { calc_uniqueness(&objs_b) };
            let uniqueness = uniq_a.min(uniq_b);

            if uniqueness < 0.7 {
                continue;
            }

            let set_b: HashSet<String> = objs_b.iter().filter_map(|o| o.get(&k)).map(|v| v.to_string()).collect();
            let overlap = if objs_a.is_empty() {
                0.0
            } else {
                let matches = objs_a
                    .iter()
                    .filter_map(|o| o.get(&k))
                    .filter(|v| set_b.contains(&v.to_string()))
                    .count();
                matches as f64 / objs_a.len() as f64
            };

            let bonus = Self::key_name_bonus(&k);
            let score = uniqueness * 40.0 + presence * 15.0 + overlap * 25.0 + bonus;
            let confidence = ((uniqueness * 0.55 + presence * 0.2 + overlap * 0.25).min(0.99) * 100.0).round() as u32;

            scored.push(CandidateKeyInfo {
                key: k,
                score,
                confidence,
            });
        }

        scored.sort_by(|x, y| y.score.partial_cmp(&x.score).unwrap_or(std::cmp::Ordering::Equal));
        scored
    }

    fn mark_all_node(key: &str, value: &Value, status: DiffStatus, path: &str) -> DiffNode {
        let mut agg = AggregatedChanges::default();
        let mut children = Vec::new();

        match value {
            Value::Object(map) => {
                for (k, v) in map {
                    let child = Self::mark_all_node(k, v, status.clone(), &format!("{}.{}", path, k));
                    agg.added += child.agg.added;
                    agg.removed += child.agg.removed;
                    children.push(child);
                }
                if status == DiffStatus::Added {
                    agg.added += if children.is_empty() { 1 } else { 0 };
                } else if status == DiffStatus::Removed {
                    agg.removed += if children.is_empty() { 1 } else { 0 };
                }
                DiffNode {
                    id: path.to_string(),
                    key: key.to_string(),
                    kind: DiffKind::Object,
                    status: status.clone(),
                    left: if status == DiffStatus::Removed { Some(value.clone()) } else { None },
                    right: if status == DiffStatus::Added { Some(value.clone()) } else { None },
                    children,
                    agg,
                    moved: None,
                    match_score: None,
                    low_confidence: None,
                    r#match: None,
                }
            }
            Value::Array(arr) => {
                for (i, v) in arr.iter().enumerate() {
                    let child = Self::mark_all_node(&format!("[{}]", i), v, status.clone(), &format!("{}[{}]", path, i));
                    agg.added += child.agg.added;
                    agg.removed += child.agg.removed;
                    children.push(child);
                }
                if status == DiffStatus::Added {
                    agg.added += if children.is_empty() { 1 } else { 0 };
                } else if status == DiffStatus::Removed {
                    agg.removed += if children.is_empty() { 1 } else { 0 };
                }
                DiffNode {
                    id: path.to_string(),
                    key: key.to_string(),
                    kind: DiffKind::Array,
                    status: status.clone(),
                    left: if status == DiffStatus::Removed { Some(value.clone()) } else { None },
                    right: if status == DiffStatus::Added { Some(value.clone()) } else { None },
                    children,
                    agg,
                    moved: None,
                    match_score: None,
                    low_confidence: None,
                    r#match: None,
                }
            }
            _ => {
                if status == DiffStatus::Added {
                    agg.added = 1;
                } else if status == DiffStatus::Removed {
                    agg.removed = 1;
                }
                DiffNode {
                    id: path.to_string(),
                    key: key.to_string(),
                    kind: DiffKind::Value,
                    status: status.clone(),
                    left: if status == DiffStatus::Removed { Some(value.clone()) } else { None },
                    right: if status == DiffStatus::Added { Some(value.clone()) } else { None },
                    children: Vec::new(),
                    agg,
                    moved: None,
                    match_score: None,
                    low_confidence: None,
                    r#match: None,
                }
            }
        }
    }

    fn diff_values(key: &str, a: &Value, b: &Value, path: &str, opts: &DiffOptions) -> DiffNode {
        let ta = Self::type_of(a);
        let tb = Self::type_of(b);

        if ta != tb {
            let mut agg = AggregatedChanges::default();
            agg.structural = 1;
            return DiffNode {
                id: path.to_string(),
                key: key.to_string(),
                kind: DiffKind::Value,
                status: DiffStatus::TypeChanged,
                left: Some(a.clone()),
                right: Some(b.clone()),
                children: Vec::new(),
                agg,
                moved: None,
                match_score: None,
                low_confidence: None,
                r#match: None,
            };
        }

        if a.is_object() {
            return Self::diff_objects(key, a, b, path, opts);
        }
        if a.is_array() {
            return Self::diff_arrays(key, a, b, path, opts);
        }

        let same = a == b;
        let mut agg = AggregatedChanges::default();
        if !same {
            agg.modified = 1;
        }

        DiffNode {
            id: path.to_string(),
            key: key.to_string(),
            kind: DiffKind::Value,
            status: if same { DiffStatus::Unchanged } else { DiffStatus::Modified },
            left: Some(a.clone()),
            right: Some(b.clone()),
            children: Vec::new(),
            agg,
            moved: None,
            match_score: None,
            low_confidence: None,
            r#match: None,
        }
    }

    fn diff_objects(key: &str, a: &Value, b: &Value, path: &str, opts: &DiffOptions) -> DiffNode {
        let map_a = a.as_object().unwrap();
        let map_b = b.as_object().unwrap();

        let mut all_keys: Vec<String> = map_a.keys().chain(map_b.keys()).cloned().collect();
        all_keys.sort();
        all_keys.dedup();

        let mut agg = AggregatedChanges::default();
        let mut children = Vec::new();

        for k in all_keys {
            let child_path = format!("{}.{}", path, k);
            let child = match (map_a.get(&k), map_b.get(&k)) {
                (Some(val_a), Some(val_b)) => Self::diff_values(&k, val_a, val_b, &child_path, opts),
                (None, Some(val_b)) => Self::mark_all_node(&k, val_b, DiffStatus::Added, &child_path),
                (Some(val_a), None) => Self::mark_all_node(&k, val_a, DiffStatus::Removed, &child_path),
                (None, None) => unreachable!(),
            };

            agg.added += child.agg.added;
            agg.removed += child.agg.removed;
            agg.modified += child.agg.modified;
            agg.structural += child.agg.structural;
            children.push(child);
        }

        let changed = !agg.is_empty();
        DiffNode {
            id: path.to_string(),
            key: key.to_string(),
            kind: DiffKind::Object,
            status: if changed { DiffStatus::Modified } else { DiffStatus::Unchanged },
            left: Some(a.clone()),
            right: Some(b.clone()),
            children,
            agg,
            moved: None,
            match_score: None,
            low_confidence: None,
            r#match: None,
        }
    }

    fn diff_arrays(key: &str, a: &Value, b: &Value, path: &str, opts: &DiffOptions) -> DiffNode {
        let arr_a = a.as_array().unwrap();
        let arr_b = b.as_array().unwrap();

        let mut agg = AggregatedChanges::default();
        let mut children = Vec::new();
        let has_objects = arr_a.iter().any(|x| x.is_object()) || arr_b.iter().any(|x| x.is_object());

        let mut match_info: ArrayMatchInfo;

        if has_objects {
            let candidates = Self::candidate_identity_keys(arr_a, arr_b);
            let override_opt = opts.overrides.get(path);

            let mut id_key: Option<String> = None;
            let mut confidence = 0;
            let mut method = "similarity".to_string();

            let manual = override_opt.map(|o| o != "__auto__").unwrap_or(false);

            if manual {
                let over = override_opt.expect("manual implies an override is present");
                if over == "__position__" {
                    method = "position".to_string();
                } else if over == "__similarity__" {
                    method = "similarity".to_string();
                } else {
                    id_key = Some(over.clone());
                    method = "key".to_string();
                    confidence = 100;
                }
            } else if !candidates.is_empty() {
                // Auto mode: adopt the highest-scoring candidate identity key.
                id_key = Some(candidates[0].key.clone());
                confidence = candidates[0].confidence;
                method = "key".to_string();
            }

            match_info = ArrayMatchInfo {
                method: method.clone(),
                key: id_key.clone(),
                confidence,
                candidates,
                manual,
            };

            if method == "position" {
                Self::position_diff(arr_a, arr_b, path, &mut children, &mut agg, opts);
            } else if let Some(k) = id_key {
                Self::identity_diff(arr_a, arr_b, &k, path, &mut children, &mut agg, opts);
            } else {
                Self::similarity_diff(arr_a, arr_b, path, &mut children, &mut agg, opts);
                if match_info.confidence == 0 {
                    match_info.confidence = 45;
                }
            }
        } else {
            match_info = ArrayMatchInfo {
                method: "value".to_string(),
                key: None,
                confidence: 100,
                candidates: Vec::new(),
                manual: false,
            };
            Self::primitive_array_diff(arr_a, arr_b, path, &mut children, &mut agg);
        }

        let changed = !agg.is_empty();
        DiffNode {
            id: path.to_string(),
            key: key.to_string(),
            kind: DiffKind::Array,
            status: if changed { DiffStatus::Modified } else { DiffStatus::Unchanged },
            left: Some(a.clone()),
            right: Some(b.clone()),
            children,
            agg,
            moved: None,
            match_score: None,
            low_confidence: None,
            r#match: Some(match_info),
        }
    }

    fn item_label(id_key: Option<&str>, v: &Value, idx_a: Option<usize>, idx_b: Option<usize>) -> String {
        if let (Some(k), Some(map)) = (id_key, v.as_object()) {
            if let Some(val) = map.get(k) {
                return format!("{}: {}", k, val);
            }
        }
        match (idx_a, idx_b) {
            (Some(a), Some(b)) if a != b => format!("[{}→{}]", a, b),
            (Some(a), _) => format!("[{}]", a),
            (_, Some(b)) => format!("[{}]", b),
            (None, None) => "[]".to_string(),
        }
    }

    fn identity_diff(
        arr_a: &[Value],
        arr_b: &[Value],
        id_key: &str,
        path: &str,
        children: &mut Vec<DiffNode>,
        agg: &mut AggregatedChanges,
        opts: &DiffOptions,
    ) {
        let key_of = |v: &Value| -> Option<String> {
            v.as_object().and_then(|m| m.get(id_key)).map(|val| val.to_string())
        };

        let mut b_map: HashMap<String, usize> = HashMap::new();
        for (i, v) in arr_b.iter().enumerate() {
            if let Some(k) = key_of(v) {
                b_map.entry(k).or_insert(i);
            }
        }

        let mut used_b = HashSet::new();
        let mut leftover_a = Vec::new();

        for (ai, av) in arr_a.iter().enumerate() {
            if let Some(k) = key_of(av) {
                if let Some(&bi) = b_map.get(&k) {
                    if !used_b.contains(&bi) {
                        used_b.insert(bi);
                        let label = Self::item_label(Some(id_key), av, Some(ai), Some(bi));
                        let mut child = Self::diff_values(&label, av, &arr_b[bi], &format!("{}[{}]", path, k), opts);
                        if ai != bi {
                            child.moved = Some(true);
                        }
                        agg.added += child.agg.added;
                        agg.removed += child.agg.removed;
                        agg.modified += child.agg.modified;
                        agg.structural += child.agg.structural;
                        children.push(child);
                        continue;
                    }
                }
            }
            leftover_a.push((ai, av));
        }

        let leftover_b: Vec<(usize, &Value)> = arr_b
            .iter()
            .enumerate()
            .filter(|(i, _)| !used_b.contains(i))
            .collect();

        Self::match_leftovers(&leftover_a, &leftover_b, Some(id_key), path, children, agg, opts, false);
    }

    fn similarity_diff(
        arr_a: &[Value],
        arr_b: &[Value],
        path: &str,
        children: &mut Vec<DiffNode>,
        agg: &mut AggregatedChanges,
        opts: &DiffOptions,
    ) {
        let la: Vec<(usize, &Value)> = arr_a.iter().enumerate().collect();
        let lb: Vec<(usize, &Value)> = arr_b.iter().enumerate().collect();
        Self::match_leftovers(&la, &lb, None, path, children, agg, opts, true);
    }

    fn match_leftovers(
        la: &[(usize, &Value)],
        lb: &[(usize, &Value)],
        id_key: Option<&str>,
        path: &str,
        children: &mut Vec<DiffNode>,
        agg: &mut AggregatedChanges,
        opts: &DiffOptions,
        mark_low_conf: bool,
    ) {
        let mut la_rem: Vec<(usize, &Value)> = la.to_vec();
        let mut lb_rem: Vec<(usize, &Value)> = lb.to_vec();

        if !la_rem.is_empty() && !lb_rem.is_empty() {
            let mut pairs = Vec::new();
            for &(ai, av) in &la_rem {
                for &(bi, bv) in &lb_rem {
                    if av.is_object() && bv.is_object() {
                        let score = Self::similarity_score(av, bv);
                        pairs.push((score, ai, bi));
                    } else if Self::is_primitive(av) && Self::is_primitive(bv) && av == bv {
                        pairs.push((1.0, ai, bi));
                    }
                }
            }

            pairs.sort_by(|x, y| y.0.partial_cmp(&x.0).unwrap_or(std::cmp::Ordering::Equal));

            let mut done_a = HashSet::new();
            let mut done_b = HashSet::new();

            for (score, ai, bi) in pairs {
                if score < 0.4 || done_a.contains(&ai) || done_b.contains(&bi) {
                    continue;
                }
                done_a.insert(ai);
                done_b.insert(bi);

                let av = la_rem.iter().find(|(i, _)| *i == ai).unwrap().1;
                let bv = lb_rem.iter().find(|(i, _)| *i == bi).unwrap().1;

                let label = Self::item_label(id_key, av, Some(ai), Some(bi));
                let mut child = Self::diff_values(&label, av, bv, &format!("{}[~{}]", path, ai), opts);
                child.match_score = Some((score * 100.0).round() as u32);
                if mark_low_conf || score < 0.999 {
                    child.low_confidence = Some(score < 0.85);
                }

                agg.added += child.agg.added;
                agg.removed += child.agg.removed;
                agg.modified += child.agg.modified;
                agg.structural += child.agg.structural;
                children.push(child);
            }

            la_rem.retain(|(i, _)| !done_a.contains(i));
            lb_rem.retain(|(i, _)| !done_b.contains(i));
        }

        for (ai, av) in la_rem {
            let label = Self::item_label(id_key, av, Some(ai), None);
            let child = Self::mark_all_node(&label, av, DiffStatus::Removed, &format!("{}[-{}]", path, ai));
            agg.removed += child.agg.removed;
            children.push(child);
        }

        for (bi, bv) in lb_rem {
            let label = Self::item_label(id_key, bv, None, Some(bi));
            let child = Self::mark_all_node(&label, bv, DiffStatus::Added, &format!("{}[+{}]", path, bi));
            agg.added += child.agg.added;
            children.push(child);
        }
    }

    fn position_diff(
        arr_a: &[Value],
        arr_b: &[Value],
        path: &str,
        children: &mut Vec<DiffNode>,
        agg: &mut AggregatedChanges,
        opts: &DiffOptions,
    ) {
        let max_len = arr_a.len().max(arr_b.len());
        for i in 0..max_len {
            let label = format!("[{}]", i);
            let child_path = format!("{}[{}]", path, i);
            let child = match (arr_a.get(i), arr_b.get(i)) {
                (Some(av), Some(bv)) => Self::diff_values(&label, av, bv, &child_path, opts),
                (None, Some(bv)) => Self::mark_all_node(&label, bv, DiffStatus::Added, &child_path),
                (Some(av), None) => Self::mark_all_node(&label, av, DiffStatus::Removed, &child_path),
                (None, None) => unreachable!(),
            };
            agg.added += child.agg.added;
            agg.removed += child.agg.removed;
            agg.modified += child.agg.modified;
            agg.structural += child.agg.structural;
            children.push(child);
        }
    }

    fn primitive_array_diff(
        arr_a: &[Value],
        arr_b: &[Value],
        path: &str,
        children: &mut Vec<DiffNode>,
        agg: &mut AggregatedChanges,
    ) {
        let mut b_left: Vec<&Value> = arr_b.iter().collect();
        let mut removed = Vec::new();

        for (ai, av) in arr_a.iter().enumerate() {
            if let Some(bi) = b_left.iter().position(|bv| *bv == av) {
                b_left.remove(bi);
                children.push(DiffNode {
                    id: format!("{}[{}]", path, ai),
                    key: format!("[{}]", ai),
                    kind: DiffKind::Value,
                    status: DiffStatus::Unchanged,
                    left: Some(av.clone()),
                    right: Some(av.clone()),
                    children: Vec::new(),
                    agg: AggregatedChanges::default(),
                    moved: None,
                    match_score: None,
                    low_confidence: None,
                    r#match: None,
                });
            } else {
                removed.push((ai, av));
            }
        }

        for (ai, av) in removed {
            agg.removed += 1;
            let mut child_agg = AggregatedChanges::default();
            child_agg.removed = 1;
            children.push(DiffNode {
                id: format!("{}[-{}]", path, ai),
                key: format!("[{}]", ai),
                kind: DiffKind::Value,
                status: DiffStatus::Removed,
                left: Some(av.clone()),
                right: None,
                children: Vec::new(),
                agg: child_agg,
                moved: None,
                match_score: None,
                low_confidence: None,
                r#match: None,
            });
        }

        for (bi, bv) in b_left.into_iter().enumerate() {
            agg.added += 1;
            let mut child_agg = AggregatedChanges::default();
            child_agg.added = 1;
            children.push(DiffNode {
                id: format!("{}[+{}]", path, bi),
                key: "[+]".to_string(),
                kind: DiffKind::Value,
                status: DiffStatus::Added,
                left: None,
                right: Some(bv.clone()),
                children: Vec::new(),
                agg: child_agg,
                moved: None,
                match_score: None,
                low_confidence: None,
                r#match: None,
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_reordered_array_objects_identity() {
        let a = json!({
            "items": [
                { "sku": "A", "name": "Item A", "price": 10 },
                { "sku": "B", "name": "Item B", "price": 20 }
            ]
        });
        let b = json!({
            "items": [
                { "sku": "B", "name": "Item B", "price": 20 },
                { "sku": "A", "name": "Item A", "price": 10 }
            ]
        });

        let diff = DiffEngine::compute(&a, &b, &DiffOptions::default());
        assert_eq!(diff.status, DiffStatus::Unchanged);
        assert_eq!(diff.agg, AggregatedChanges::default());
    }

    fn items_node(diff: &DiffNode) -> &DiffNode {
        diff.children.iter().find(|c| c.key == "items").expect("items node")
    }

    #[test]
    fn auto_mode_selects_identity_key() {
        let a = json!({ "items": [{ "id": "A", "v": 1 }, { "id": "B", "v": 2 }] });
        let b = json!({ "items": [{ "id": "B", "v": 2 }, { "id": "A", "v": 9 }] });

        let diff = DiffEngine::compute(&a, &b, &DiffOptions::default());
        let items = items_node(&diff);
        let m = items.r#match.as_ref().expect("array match info");

        assert_eq!(m.method, "key");
        assert_eq!(m.key.as_deref(), Some("id"));
        assert!(!m.manual);
        // Aligned by id: only A.v changed, and both rows are marked as moved.
        assert_eq!(items.agg.modified, 1);
        assert_eq!(items.agg.added, 0);
        assert_eq!(items.agg.removed, 0);
        assert!(items.children.iter().all(|c| c.moved == Some(true)));
    }

    #[test]
    fn position_override_aligns_by_index() {
        let a = json!({ "items": [{ "id": "A", "v": 1 }, { "id": "B", "v": 2 }] });
        let b = json!({ "items": [{ "id": "B", "v": 2 }, { "id": "A", "v": 1 }] });

        let mut overrides = HashMap::new();
        overrides.insert("$.items".to_string(), "__position__".to_string());
        let diff = DiffEngine::compute(&a, &b, &DiffOptions { overrides });
        let items = items_node(&diff);
        let m = items.r#match.as_ref().expect("array match info");

        assert_eq!(m.method, "position");
        assert!(m.manual);
        // Index alignment sees every field of both rows as modified.
        assert_eq!(items.agg.modified, 4);
    }

    #[test]
    fn similarity_override_reports_fallback_confidence() {
        let a = json!({ "items": [{ "id": "A", "v": 1 }] });
        let b = json!({ "items": [{ "id": "A", "v": 2 }] });

        let mut overrides = HashMap::new();
        overrides.insert("$.items".to_string(), "__similarity__".to_string());
        let diff = DiffEngine::compute(&a, &b, &DiffOptions { overrides });
        let m = items_node(&diff).r#match.as_ref().expect("array match info").clone();

        assert_eq!(m.method, "similarity");
        assert!(m.manual);
        assert_eq!(m.confidence, 45);
    }

    #[test]
    fn explicit_key_override_wins_over_auto_candidate() {
        let a = json!({ "items": [{ "id": 1, "sku": "X", "qty": 1 }, { "id": 2, "sku": "Y", "qty": 2 }] });
        let b = json!({ "items": [{ "id": 2, "sku": "X", "qty": 5 }, { "id": 1, "sku": "Y", "qty": 7 }] });

        let mut overrides = HashMap::new();
        overrides.insert("$.items".to_string(), "sku".to_string());
        let diff = DiffEngine::compute(&a, &b, &DiffOptions { overrides });
        let items = items_node(&diff);
        let m = items.r#match.as_ref().expect("array match info");

        assert_eq!(m.method, "key");
        assert_eq!(m.key.as_deref(), Some("sku"));
        assert_eq!(m.confidence, 100);
        // Matched on sku: id and qty differ on both rows.
        assert_eq!(items.agg.modified, 4);
    }

    #[test]
    fn candidate_keys_are_offered_for_manual_selection() {
        let a = json!({ "items": [{ "id": 1, "sku": "X" }, { "id": 2, "sku": "Y" }] });
        let b = json!({ "items": [{ "id": 1, "sku": "X" }, { "id": 2, "sku": "Z" }] });

        let diff = DiffEngine::compute(&a, &b, &DiffOptions::default());
        let m = items_node(&diff).r#match.as_ref().expect("array match info");
        let keys: Vec<&str> = m.candidates.iter().map(|c| c.key.as_str()).collect();

        assert!(keys.contains(&"id"), "candidates should include id: {:?}", keys);
        assert!(keys.contains(&"sku"), "candidates should include sku: {:?}", keys);
    }

    #[test]
    fn primitive_arrays_match_order_insensitively() {
        let a = json!({ "tags": ["a", "b", "c"] });
        let b = json!({ "tags": ["c", "a", "d"] });

        let diff = DiffEngine::compute(&a, &b, &DiffOptions::default());
        let tags = diff.children.iter().find(|c| c.key == "tags").expect("tags node");

        assert_eq!(tags.agg.removed, 1); // "b"
        assert_eq!(tags.agg.added, 1); // "d"
        assert_eq!(tags.agg.modified, 0);
    }

    #[test]
    fn type_change_counts_as_structural() {
        let a = json!({ "count": 5 });
        let b = json!({ "count": "5" });

        let diff = DiffEngine::compute(&a, &b, &DiffOptions::default());
        assert_eq!(diff.agg.structural, 1);
        assert_eq!(diff.agg.modified, 0);
        assert_eq!(diff.children[0].status, DiffStatus::TypeChanged);
    }
}
