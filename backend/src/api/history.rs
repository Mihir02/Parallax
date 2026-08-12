use crate::db::Db;
use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::HashMap;
use uuid::Uuid;

type ApiError = (StatusCode, Json<serde_json::Value>);

fn default_type() -> String {
    "JSON Compare".to_string()
}
fn default_source() -> String {
    "User Input".to_string()
}
fn default_left_label() -> String {
    "Left Input".to_string()
}
fn default_right_label() -> String {
    "Right Input".to_string()
}
fn default_strategy() -> String {
    "Auto".to_string()
}
fn default_overrides() -> String {
    "{}".to_string()
}

/// Everything needed to list a run and fully restore it.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HistoryItem {
    pub id: String,
    pub created_at: String,
    #[serde(default = "default_type")]
    pub comparison_type: String,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub endpoint_name: String,
    #[serde(default)]
    pub method: String,
    #[serde(default)]
    pub path: String,
    #[serde(default = "default_left_label")]
    pub left_label: String,
    #[serde(default = "default_right_label")]
    pub right_label: String,
    #[serde(default)]
    pub env_a_name: String,
    #[serde(default)]
    pub env_b_name: String,
    #[serde(default)]
    pub status_a: u16,
    #[serde(default)]
    pub status_b: u16,
    #[serde(default)]
    pub time_a_ms: u64,
    #[serde(default)]
    pub time_b_ms: u64,
    #[serde(default)]
    pub added_count: usize,
    #[serde(default)]
    pub removed_count: usize,
    #[serde(default)]
    pub modified_count: usize,
    #[serde(default)]
    pub structural_count: usize,
    #[serde(default)]
    pub left_json: String,
    #[serde(default)]
    pub right_json: String,
    #[serde(default = "default_strategy")]
    pub array_strategy: String,
    /// Full per-array override map, so restoring reproduces the exact diff.
    #[serde(default = "default_overrides")]
    pub overrides_json: String,
    /// Serialized RequestSpec for each side (API comparisons only).
    #[serde(default)]
    pub left_request_json: String,
    #[serde(default)]
    pub right_request_json: String,
}

/// Insert-side view of a history row; `id` and `created_at` are assigned here.
#[derive(Debug, Clone, Default)]
pub struct HistoryRecord {
    pub comparison_type: String,
    pub source: String,
    pub endpoint_name: String,
    pub method: String,
    pub path: String,
    pub left_label: String,
    pub right_label: String,
    pub env_a_name: String,
    pub env_b_name: String,
    pub status_a: u16,
    pub status_b: u16,
    pub time_a_ms: u64,
    pub time_b_ms: u64,
    pub added_count: usize,
    pub removed_count: usize,
    pub modified_count: usize,
    pub structural_count: usize,
    pub left_json: String,
    pub right_json: String,
    pub array_strategy: String,
    pub overrides_json: String,
    pub left_request_json: String,
    pub right_request_json: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateHistoryPayload {
    #[serde(default = "default_type")]
    pub comparison_type: String,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub endpoint_name: String,
    #[serde(default)]
    pub method: String,
    #[serde(default)]
    pub path: String,
    #[serde(default = "default_left_label")]
    pub left_label: String,
    #[serde(default = "default_right_label")]
    pub right_label: String,
    #[serde(default)]
    pub env_a_name: String,
    #[serde(default)]
    pub env_b_name: String,
    #[serde(default)]
    pub status_a: u16,
    #[serde(default)]
    pub status_b: u16,
    #[serde(default)]
    pub time_a_ms: u64,
    #[serde(default)]
    pub time_b_ms: u64,
    #[serde(default)]
    pub added_count: usize,
    #[serde(default)]
    pub removed_count: usize,
    #[serde(default)]
    pub modified_count: usize,
    #[serde(default)]
    pub structural_count: usize,
    #[serde(default)]
    pub left_json: String,
    #[serde(default)]
    pub right_json: String,
    #[serde(default)]
    pub overrides: HashMap<String, String>,
}

/// Human-readable summary of the array-matching strategy in play, for the
/// history list. Overrides are keyed by array path, so a run can mix modes.
pub fn strategy_label(overrides: &HashMap<String, String>) -> String {
    let mut manual: Vec<&String> = overrides
        .values()
        .filter(|v| v.as_str() != "__auto__")
        .collect();
    if manual.is_empty() {
        return "Auto".to_string();
    }
    manual.sort();
    manual.dedup();

    let describe = |v: &str| match v {
        "__position__" => "Position".to_string(),
        "__similarity__" => "Structural".to_string(),
        key => format!("Key: {}", key),
    };

    if manual.len() == 1 {
        describe(manual[0])
    } else {
        format!("Mixed ({})", manual.len())
    }
}

const SELECT_COLUMNS: &str = "id, created_at, comparison_type, source, endpoint_name, method, path,
     left_label, right_label, env_a_name, env_b_name, status_a, status_b,
     time_a_ms, time_b_ms, added_count, removed_count, modified_count,
     structural_count, left_json, right_json, array_strategy, overrides_json,
     left_request_json, right_request_json";

fn map_row(row: &rusqlite::Row) -> rusqlite::Result<HistoryItem> {
    Ok(HistoryItem {
        id: row.get::<_, Option<String>>(0)?.unwrap_or_default(),
        created_at: row.get::<_, Option<String>>(1)?.unwrap_or_default(),
        comparison_type: row.get::<_, Option<String>>(2)?.unwrap_or_else(default_type),
        source: row.get::<_, Option<String>>(3)?.unwrap_or_else(default_source),
        endpoint_name: row.get::<_, Option<String>>(4)?.unwrap_or_default(),
        method: row.get::<_, Option<String>>(5)?.unwrap_or_default(),
        path: row.get::<_, Option<String>>(6)?.unwrap_or_default(),
        left_label: row.get::<_, Option<String>>(7)?.unwrap_or_else(default_left_label),
        right_label: row.get::<_, Option<String>>(8)?.unwrap_or_else(default_right_label),
        env_a_name: row.get::<_, Option<String>>(9)?.unwrap_or_default(),
        env_b_name: row.get::<_, Option<String>>(10)?.unwrap_or_default(),
        status_a: row.get::<_, Option<i64>>(11)?.unwrap_or(0) as u16,
        status_b: row.get::<_, Option<i64>>(12)?.unwrap_or(0) as u16,
        time_a_ms: row.get::<_, Option<i64>>(13)?.unwrap_or(0) as u64,
        time_b_ms: row.get::<_, Option<i64>>(14)?.unwrap_or(0) as u64,
        added_count: row.get::<_, Option<i64>>(15)?.unwrap_or(0) as usize,
        removed_count: row.get::<_, Option<i64>>(16)?.unwrap_or(0) as usize,
        modified_count: row.get::<_, Option<i64>>(17)?.unwrap_or(0) as usize,
        structural_count: row.get::<_, Option<i64>>(18)?.unwrap_or(0) as usize,
        left_json: row.get::<_, Option<String>>(19)?.unwrap_or_default(),
        right_json: row.get::<_, Option<String>>(20)?.unwrap_or_default(),
        array_strategy: row.get::<_, Option<String>>(21)?.unwrap_or_else(default_strategy),
        overrides_json: row.get::<_, Option<String>>(22)?.unwrap_or_else(default_overrides),
        left_request_json: row.get::<_, Option<String>>(23)?.unwrap_or_default(),
        right_request_json: row.get::<_, Option<String>>(24)?.unwrap_or_default(),
    })
}

fn insert_record(conn: &Connection, id: &str, created_at: &str, r: &HistoryRecord) -> rusqlite::Result<usize> {
    conn.execute(
        "INSERT INTO history (
            id, created_at, comparison_type, source, endpoint_name, method, path,
            left_label, right_label, env_a_name, env_b_name, status_a, status_b,
            time_a_ms, time_b_ms, added_count, removed_count, modified_count,
            structural_count, left_json, right_json, array_strategy, overrides_json,
            left_request_json, right_request_json, request_json, response_json
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15,
                  ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24, ?25, '', '')",
        rusqlite::params![
            id,
            created_at,
            &r.comparison_type,
            &r.source,
            &r.endpoint_name,
            &r.method,
            &r.path,
            &r.left_label,
            &r.right_label,
            &r.env_a_name,
            &r.env_b_name,
            r.status_a as i64,
            r.status_b as i64,
            r.time_a_ms as i64,
            r.time_b_ms as i64,
            r.added_count as i64,
            r.removed_count as i64,
            r.modified_count as i64,
            r.structural_count as i64,
            &r.left_json,
            &r.right_json,
            &r.array_strategy,
            &r.overrides_json,
            &r.left_request_json,
            &r.right_request_json,
        ],
    )
}

/// Persist a run and return its id. Used by both the JSON-compare endpoint and
/// the API-comparison endpoint.
pub fn insert(db: &Db, record: HistoryRecord) -> rusqlite::Result<String> {
    let id = format!("hist_{}", Uuid::new_v4().simple());
    let created_at = Utc::now().to_rfc3339();
    db.with_conn(|conn| insert_record(conn, &id, &created_at, &record))?;
    Ok(id)
}

/// Persist a run, logging rather than propagating failures: a comparison that
/// succeeded should still be returned to the caller if only the write failed.
pub fn insert_logged(db: &Db, record: HistoryRecord) -> Option<String> {
    match insert(db, record) {
        Ok(id) => Some(id),
        Err(e) => {
            tracing::error!("failed to persist history entry: {}", e);
            None
        }
    }
}

pub async fn handle_get_history(State(db): State<Db>) -> Result<Json<Vec<HistoryItem>>, ApiError> {
    let items = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare(&format!(
                "SELECT {} FROM history ORDER BY created_at DESC LIMIT 200",
                SELECT_COLUMNS
            ))?;
            let rows = stmt.query_map([], map_row)?;
            rows.collect::<rusqlite::Result<Vec<_>>>()
        })
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })?;

    Ok(Json(items))
}

pub async fn handle_get_history_item(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<HistoryItem>, ApiError> {
    let item = db
        .with_conn(|conn| {
            let mut stmt =
                conn.prepare(&format!("SELECT {} FROM history WHERE id = ?1", SELECT_COLUMNS))?;
            let mut rows = stmt.query_map([&id], map_row)?;
            rows.next().transpose()
        })
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })?;

    item.map(Json).ok_or_else(|| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No history entry with id {}", id) })),
        )
    })
}

pub async fn handle_save_history(
    State(db): State<Db>,
    Json(payload): Json<CreateHistoryPayload>,
) -> Result<Json<HistoryItem>, ApiError> {
    let record = HistoryRecord {
        comparison_type: payload.comparison_type,
        source: payload.source,
        endpoint_name: payload.endpoint_name,
        method: payload.method,
        path: payload.path,
        left_label: payload.left_label,
        right_label: payload.right_label,
        env_a_name: payload.env_a_name,
        env_b_name: payload.env_b_name,
        status_a: payload.status_a,
        status_b: payload.status_b,
        time_a_ms: payload.time_a_ms,
        time_b_ms: payload.time_b_ms,
        added_count: payload.added_count,
        removed_count: payload.removed_count,
        modified_count: payload.modified_count,
        structural_count: payload.structural_count,
        left_json: payload.left_json,
        right_json: payload.right_json,
        array_strategy: strategy_label(&payload.overrides),
        overrides_json: serde_json::to_string(&payload.overrides).unwrap_or_else(|_| "{}".into()),
        left_request_json: String::new(),
        right_request_json: String::new(),
    };

    let id = insert(&db, record).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "error": e.to_string() })),
        )
    })?;

    handle_get_history_item(State(db), Path(id)).await
}

pub async fn handle_delete_history_item(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let deleted = db
        .with_conn(|conn| conn.execute("DELETE FROM history WHERE id = ?1", [&id]))
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "error": e.to_string() })),
            )
        })?;

    if deleted == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No history entry with id {}", id) })),
        ));
    }
    Ok(Json(json!({ "deleted": id })))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn overrides(pairs: &[(&str, &str)]) -> HashMap<String, String> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect()
    }

    #[test]
    fn strategy_label_describes_the_selected_mode() {
        assert_eq!(strategy_label(&overrides(&[])), "Auto");
        assert_eq!(strategy_label(&overrides(&[("$.a", "__auto__")])), "Auto");
        assert_eq!(
            strategy_label(&overrides(&[("$.a", "__position__")])),
            "Position"
        );
        assert_eq!(
            strategy_label(&overrides(&[("$.a", "__similarity__")])),
            "Structural"
        );
        assert_eq!(strategy_label(&overrides(&[("$.a", "sku")])), "Key: sku");
        assert_eq!(
            strategy_label(&overrides(&[("$.a", "sku"), ("$.b", "__position__")])),
            "Mixed (2)"
        );
    }

    #[test]
    fn history_round_trips_through_sqlite() {
        let db = Db::open_in_memory().expect("db");
        let id = insert(
            &db,
            HistoryRecord {
                comparison_type: "JSON Compare".into(),
                source: "User Input".into(),
                left_label: "Legacy".into(),
                right_label: "New".into(),
                left_json: "{\"a\":1}".into(),
                right_json: "{\"a\":2}".into(),
                array_strategy: "Auto".into(),
                overrides_json: "{\"$.items\":\"sku\"}".into(),
                modified_count: 1,
                ..Default::default()
            },
        )
        .expect("insert");

        let stored = db
            .with_conn(|conn| {
                let mut stmt = conn
                    .prepare(&format!("SELECT {} FROM history WHERE id = ?1", SELECT_COLUMNS))?;
                let mut rows = stmt.query_map([&id], map_row)?;
                rows.next().transpose()
            })
            .expect("query")
            .expect("row");

        assert_eq!(stored.left_label, "Legacy");
        assert_eq!(stored.right_label, "New");
        assert_eq!(stored.left_json, "{\"a\":1}");
        assert_eq!(stored.overrides_json, "{\"$.items\":\"sku\"}");
        assert_eq!(stored.modified_count, 1);
    }
}
