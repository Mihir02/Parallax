use crate::models::environment::EnvVariable;
use serde_json::Value;

/// The parsed shape both import formats normalize into.
#[derive(Debug, Clone)]
pub struct ParsedEnvironment {
    pub name: String,
    pub base_url: String,
    pub variables: Vec<EnvVariable>,
}

/// Variable names conventionally holding the environment's base URL.
const BASE_URL_KEYS: &[&str] = &["base_url", "baseurl", "host", "hostname", "origin", "server", "url"];

pub struct PostmanEnvParser;

impl PostmanEnvParser {
    /// Parse an environment definition from either:
    /// - a Postman environment export: `{ name, values: [{key, value, enabled?, type?}] }`
    ///   (`type == "secret"` marks the variable secret), or
    /// - Parallax's own shape: `{ name, base_url?, variables: [{key, value, enabled, secret}] }`.
    pub fn parse(json_str: &str) -> Result<ParsedEnvironment, String> {
        let val: Value =
            serde_json::from_str(json_str).map_err(|e| format!("Invalid JSON payload: {}", e))?;

        let obj = val
            .as_object()
            .ok_or_else(|| "Expected a JSON object.".to_string())?;

        if obj.contains_key("values") {
            Self::parse_postman(&val)
        } else if obj.contains_key("variables") {
            Self::parse_native(&val)
        } else {
            Err("Not an environment definition: expected a Postman export with `values` \
                 or a Parallax environment with `variables`."
                .to_string())
        }
    }

    fn value_to_string(v: &Value) -> String {
        match v {
            Value::String(s) => s.clone(),
            Value::Number(n) => n.to_string(),
            Value::Bool(b) => b.to_string(),
            Value::Null => String::new(),
            other => other.to_string(),
        }
    }

    fn extract_base_url(variables: &[EnvVariable], explicit: Option<&str>) -> String {
        if let Some(url) = explicit {
            if !url.trim().is_empty() {
                return url.trim().to_string();
            }
        }
        variables
            .iter()
            .find(|v| v.enabled && BASE_URL_KEYS.contains(&v.key.to_lowercase().as_str()))
            .map(|v| v.value.trim().to_string())
            .filter(|s| s.starts_with("http://") || s.starts_with("https://"))
            .unwrap_or_default()
    }

    fn parse_postman(val: &Value) -> Result<ParsedEnvironment, String> {
        let name = val
            .get("name")
            .and_then(|n| n.as_str())
            .unwrap_or("Imported environment")
            .to_string();

        let values = val
            .get("values")
            .and_then(|v| v.as_array())
            .ok_or_else(|| "Postman environment `values` must be an array.".to_string())?;

        let mut variables = Vec::new();
        for item in values {
            let Some(key) = item.get("key").and_then(|k| k.as_str()) else {
                continue;
            };
            if key.trim().is_empty() {
                continue;
            }
            variables.push(EnvVariable {
                key: key.to_string(),
                value: item.get("value").map(Self::value_to_string).unwrap_or_default(),
                enabled: item.get("enabled").and_then(|e| e.as_bool()).unwrap_or(true),
                secret: item.get("type").and_then(|t| t.as_str()) == Some("secret"),
            });
        }

        if variables.is_empty() {
            return Err("The environment contains no variables.".to_string());
        }

        let base_url = Self::extract_base_url(&variables, None);
        Ok(ParsedEnvironment { name, base_url, variables })
    }

    fn parse_native(val: &Value) -> Result<ParsedEnvironment, String> {
        let name = val
            .get("name")
            .and_then(|n| n.as_str())
            .unwrap_or("Imported environment")
            .to_string();

        let vars_val = val
            .get("variables")
            .and_then(|v| v.as_array())
            .ok_or_else(|| "`variables` must be an array.".to_string())?;

        let mut variables = Vec::new();
        for item in vars_val {
            let Some(key) = item.get("key").and_then(|k| k.as_str()) else {
                continue;
            };
            if key.trim().is_empty() {
                continue;
            }
            variables.push(EnvVariable {
                key: key.to_string(),
                value: item.get("value").map(Self::value_to_string).unwrap_or_default(),
                enabled: item.get("enabled").and_then(|e| e.as_bool()).unwrap_or(true),
                secret: item.get("secret").and_then(|s| s.as_bool()).unwrap_or(false),
            });
        }

        let explicit = val.get("base_url").and_then(|b| b.as_str());
        let base_url = Self::extract_base_url(&variables, explicit);
        Ok(ParsedEnvironment { name, base_url, variables })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_postman_environment_export() {
        let json = r#"{
            "id": "abc",
            "name": "Staging",
            "values": [
                { "key": "baseUrl", "value": "https://staging.api.test", "enabled": true },
                { "key": "apiKey", "value": "sk_123", "type": "secret", "enabled": true },
                { "key": "legacy", "value": "x", "enabled": false }
            ],
            "_postman_variable_scope": "environment"
        }"#;

        let parsed = PostmanEnvParser::parse(json).expect("parse");
        assert_eq!(parsed.name, "Staging");
        assert_eq!(parsed.base_url, "https://staging.api.test");
        assert_eq!(parsed.variables.len(), 3);
        assert!(parsed.variables[1].secret);
        assert!(!parsed.variables[2].enabled);
    }

    #[test]
    fn parses_native_shape() {
        let json = r#"{
            "name": "Prod",
            "base_url": "https://api.prod.test",
            "variables": [
                { "key": "token", "value": "t", "enabled": true, "secret": true }
            ]
        }"#;

        let parsed = PostmanEnvParser::parse(json).expect("parse");
        assert_eq!(parsed.base_url, "https://api.prod.test");
        assert!(parsed.variables[0].secret);
    }

    #[test]
    fn rejects_garbage_with_a_readable_message() {
        assert!(PostmanEnvParser::parse("not json").unwrap_err().contains("Invalid JSON"));
        assert!(PostmanEnvParser::parse("{\"foo\":1}")
            .unwrap_err()
            .contains("Not an environment definition"));
        assert!(PostmanEnvParser::parse("{\"name\":\"x\",\"values\":[]}")
            .unwrap_err()
            .contains("no variables"));
    }

    #[test]
    fn base_url_falls_back_to_conventional_variable_names() {
        let json = r#"{ "name": "E", "values": [
            { "key": "host", "value": "https://h.test" },
            { "key": "other", "value": "1" }
        ]}"#;
        let parsed = PostmanEnvParser::parse(json).expect("parse");
        assert_eq!(parsed.base_url, "https://h.test");

        // A non-URL host value is not adopted as the base URL.
        let json2 = r#"{ "name": "E", "values": [ { "key": "host", "value": "not a url" } ]}"#;
        assert_eq!(PostmanEnvParser::parse(json2).expect("parse").base_url, "");
    }
}
