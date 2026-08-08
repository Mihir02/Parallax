use chrono::Utc;
use regex::Regex;
use std::collections::HashMap;
use uuid::Uuid;

pub struct VarResolver;

impl VarResolver {
    pub fn dynamic_var(key: &str) -> Option<String> {
        match key {
            "$guid" | "$randomUUID" => Some(Uuid::new_v4().to_string()),
            "$timestamp" => Some(Utc::now().timestamp().to_string()),
            "$isoTimestamp" => Some(Utc::now().to_rfc3339()),
            "$randomInt" => {
                let val: u32 = rand_simple();
                Some((val % 1000).to_string())
            }
            _ => None,
        }
    }

    pub fn resolve_var(key: &str, orig: &str, encoded: bool, vars: &HashMap<String, String>) -> String {
        let k = key.trim();
        if k.starts_with('$') {
            if let Some(dyn_val) = Self::dynamic_var(k) {
                return if encoded {
                    urlencoding_simple(&dyn_val)
                } else {
                    dyn_val
                };
            }
        }
        if let Some(v) = vars.get(k) {
            if !v.is_empty() {
                return if encoded {
                    urlencoding_simple(v)
                } else {
                    v.clone()
                };
            }
        }
        orig.to_string()
    }

    pub fn apply_vars(s: &str, vars: &HashMap<String, String>) -> String {
        if s.is_empty() {
            return s.to_string();
        }
        let re_plain = Regex::new(r"\{\{([^{}]+)\}\}").unwrap();
        let s1 = re_plain.replace_all(s, |caps: &regex::Captures| {
            let key = &caps[1];
            let orig = &caps[0];
            Self::resolve_var(key, orig, false, vars)
        });

        let re_enc = Regex::new(r"(?i)%7B%7B([^%]+?)%7D%7D").unwrap();
        let s2 = re_enc.replace_all(&s1, |caps: &regex::Captures| {
            let key = &caps[1];
            let orig = &caps[0];
            Self::resolve_var(key, orig, true, vars)
        });

        s2.to_string()
    }
}

fn rand_simple() -> u32 {
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .subsec_nanos();
    now
}

fn urlencoding_simple(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_variable_substitution() {
        let mut vars = HashMap::new();
        vars.insert("baseUrl".to_string(), "https://api.example.com".to_string());
        vars.insert("id".to_string(), "123".to_string());

        let raw = "{{baseUrl}}/items/{{id}}";
        let res = VarResolver::apply_vars(raw, &vars);
        assert_eq!(res, "https://api.example.com/items/123");
    }
}
