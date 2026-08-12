use crate::models::collection::{Collection, CollectionEndpoint};
use crate::models::request::HeaderPair;
use serde_json::Value;
use std::collections::HashMap;

pub struct PostmanParser;

impl PostmanParser {
    pub fn parse(json_str: &str) -> Result<Collection, String> {
        let val: Value = serde_json::from_str(json_str)
            .map_err(|e| format!("Invalid JSON payload: {}", e))?;

        if val.get("item").is_none() {
            return Err("Not a Postman v2.x collection (missing `item`).".to_string());
        }

        let name = val
            .get("info")
            .and_then(|i| i.get("name"))
            .and_then(|n| n.as_str())
            .unwrap_or("Untitled collection")
            .to_string();

        let mut vars = HashMap::new();
        if let Some(var_arr) = val.get("variable").and_then(|v| v.as_array()) {
            for v in var_arr {
                if let (Some(k), Some(val_obj)) = (v.get("key").and_then(|k| k.as_str()), v.get("value")) {
                    if v.get("disabled").and_then(|d| d.as_bool()) != Some(true) {
                        let val_str = match val_obj {
                            Value::String(s) => s.clone(),
                            Value::Number(n) => n.to_string(),
                            Value::Bool(b) => b.to_string(),
                            _ => "".to_string(),
                        };
                        vars.insert(k.to_string(), val_str);
                    }
                }
            }
        }

        let mut endpoints = Vec::new();
        if let Some(items) = val.get("item").and_then(|i| i.as_array()) {
            Self::walk_items(items, Vec::new(), &mut endpoints, &mut vars);
        }

        if endpoints.is_empty() {
            return Err("Collection contains no requests.".to_string());
        }

        Ok(Collection {
            id: uuid::Uuid::new_v4().to_string(),
            name,
            endpoints,
            vars,
        })
    }

    fn walk_items(
        items: &[Value],
        folders: Vec<String>,
        endpoints: &mut Vec<CollectionEndpoint>,
        vars: &mut HashMap<String, String>,
    ) {
        for it in items {
            if let Some(var_arr) = it.get("variable").and_then(|v| v.as_array()) {
                for v in var_arr {
                    if let (Some(k), Some(val_obj)) = (v.get("key").and_then(|k| k.as_str()), v.get("value")) {
                        if v.get("disabled").and_then(|d| d.as_bool()) != Some(true) && !vars.contains_key(k) {
                            let val_str = match val_obj {
                                Value::String(s) => s.clone(),
                                Value::Number(n) => n.to_string(),
                                Value::Bool(b) => b.to_string(),
                                _ => "".to_string(),
                            };
                            vars.insert(k.to_string(), val_str);
                        }
                    }
                }
            }

            if let Some(sub_items) = it.get("item").and_then(|i| i.as_array()) {
                let folder_name = it.get("name").and_then(|n| n.as_str()).unwrap_or("folder").to_string();
                let mut next_folders = folders.clone();
                next_folders.push(folder_name);
                Self::walk_items(sub_items, next_folders, endpoints, vars);
            } else if let Some(req) = it.get("request") {
                let name = it.get("name").and_then(|n| n.as_str()).unwrap_or("Unnamed Request").to_string();
                let method = req
                    .get("method")
                    .and_then(|m| m.as_str())
                    .unwrap_or("GET")
                    .to_uppercase();

                let (path, query) = Self::extract_path(req.get("url"));

                let mut headers = Vec::new();
                if let Some(hdr_arr) = req.get("header").and_then(|h| h.as_array()) {
                    for h in hdr_arr {
                        if h.get("disabled").and_then(|d| d.as_bool()) != Some(true) {
                            if let (Some(k), Some(v)) = (
                                h.get("key").and_then(|k| k.as_str()),
                                h.get("value").and_then(|v| v.as_str()),
                            ) {
                                headers.push(HeaderPair {
                                    key: k.to_string(),
                                    value: v.to_string(),
                                });
                            }
                        }
                    }
                }

                let body = req.get("body").and_then(|b| {
                    if b.get("mode").and_then(|m| m.as_str()) == Some("raw") {
                        b.get("raw").and_then(|r| r.as_str()).map(|s| s.to_string())
                    } else {
                        None
                    }
                });

                // Postman scripts ride along in `event` blocks.
                let (pre_request_script, test_script) = Self::extract_scripts(it);

                let ep = CollectionEndpoint {
                    id: endpoints.len(),
                    name,
                    method,
                    path,
                    query,
                    headers,
                    body,
                    folder: folders.join(" / "),
                    pre_request_script,
                    test_script,
                };
                endpoints.push(ep);
            }
        }
    }

    /// Pull `prerequest` / `test` script bodies from a Postman item's events.
    fn extract_scripts(item: &Value) -> (String, String) {
        let mut pre = String::new();
        let mut test = String::new();

        if let Some(events) = item.get("event").and_then(|e| e.as_array()) {
            for ev in events {
                let listen = ev.get("listen").and_then(|l| l.as_str()).unwrap_or("");
                let code = ev
                    .get("script")
                    .and_then(|s| s.get("exec"))
                    .and_then(|e| e.as_array())
                    .map(|lines| {
                        lines
                            .iter()
                            .filter_map(|l| l.as_str())
                            .collect::<Vec<_>>()
                            .join("\n")
                    })
                    .unwrap_or_default();
                if code.trim().is_empty() {
                    continue;
                }
                match listen {
                    "prerequest" => pre = code,
                    "test" => test = code,
                    _ => {}
                }
            }
        }
        (pre, test)
    }

    fn extract_path(url_val: Option<&Value>) -> (String, String) {
        let Some(url) = url_val else {
            return ("/".to_string(), "".to_string());
        };

        if let Some(s) = url.as_str() {
            return Self::split_raw(s);
        }

        if let Some(raw) = url.get("raw").and_then(|r| r.as_str()) {
            let (p, mut q) = Self::split_raw(raw);
            if q.is_empty() {
                if let Some(q_arr) = url.get("query").and_then(|q| q.as_array()) {
                    let parts: Vec<String> = q_arr
                        .iter()
                        .filter(|q_item| q_item.get("disabled").and_then(|d| d.as_bool()) != Some(true))
                        .filter_map(|q_item| {
                            let k = q_item.get("key").and_then(|k| k.as_str())?;
                            let v = q_item.get("value").and_then(|v| v.as_str()).unwrap_or("");
                            Some(format!("{}={}", k, v))
                        })
                        .collect();
                    if !parts.is_empty() {
                        q = format!("?{}", parts.join("&"));
                    }
                }
            }
            return (p, q);
        }

        let path_parts = url
            .get("path")
            .and_then(|p| p.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|x| x.as_str())
                    .collect::<Vec<&str>>()
                    .join("/")
            })
            .unwrap_or_default();
        let path = format!("/{}", path_parts);

        let query = url
            .get("query")
            .and_then(|q| q.as_array())
            .map(|q_arr| {
                let parts: Vec<String> = q_arr
                    .iter()
                    .filter(|x| x.get("disabled").and_then(|d| d.as_bool()) != Some(true))
                    .filter_map(|x| {
                        let k = x.get("key").and_then(|k| k.as_str())?;
                        let v = x.get("value").and_then(|v| v.as_str()).unwrap_or("");
                        Some(format!("{}={}", k, v))
                    })
                    .collect();
                if parts.is_empty() {
                    "".to_string()
                } else {
                    format!("?{}", parts.join("&"))
                }
            })
            .unwrap_or_default();

        (path, query)
    }

    fn split_raw(raw: &str) -> (String, String) {
        let mut s = raw.trim().to_string();
        let re_base = regex::Regex::new(r"^\{\{[^}]+\}\}").unwrap();
        s = re_base.replace(&s, "").to_string();
        let re_http = regex::Regex::new(r"(?i)^https?://[^/]+").unwrap();
        s = re_http.replace(&s, "").to_string();

        if !s.starts_with('/') {
            s = format!("/{}", s);
        }

        if let Some(qi) = s.find('?') {
            (s[..qi].to_string(), s[qi..].to_string())
        } else {
            (s, "".to_string())
        }
    }
}
