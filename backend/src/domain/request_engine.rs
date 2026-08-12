use crate::domain::var_resolver::VarResolver;
use crate::models::environment::EnvironmentEntity;
use crate::models::request::{AuthSpec, BodySpec, HeaderPair, RequestSpec};
use crate::models::response::ExecutedResponse;
use self::base64_lite::encode as b64;
use std::collections::HashMap;
use std::time::{Duration, Instant};

/// Headers set by the transport that must never be forwarded verbatim.
/// Mirrors the HOP_BY_HOP list in reference/backend/server.py.
const HOP_BY_HOP: &[&str] = &[
    "host",
    "content-length",
    "connection",
    "keep-alive",
    "transfer-encoding",
    "te",
    "trailer",
    "upgrade",
    "proxy-authorization",
    "proxy-connection",
    "accept-encoding",
];

const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

pub struct RequestEngine;

/// The environment a request resolves against: a base URL plus variables.
#[derive(Debug, Clone, Default)]
pub struct ResolvedEnvironment {
    pub name: String,
    pub base_url: String,
    pub variables: HashMap<String, String>,
}

impl From<&EnvironmentEntity> for ResolvedEnvironment {
    fn from(env: &EnvironmentEntity) -> Self {
        let mut variables = HashMap::new();
        for v in &env.variables {
            if v.enabled {
                variables.insert(v.key.clone(), v.value.clone());
            }
        }
        Self {
            name: env.name.clone(),
            base_url: env.base_url.clone(),
            variables,
        }
    }
}

impl RequestEngine {
    /// Layer the request's ad-hoc variables on top of the environment's.
    fn merged_variables(spec: &RequestSpec, env: &ResolvedEnvironment) -> HashMap<String, String> {
        let mut vars = env.variables.clone();
        if !env.base_url.is_empty() {
            // Expose the environment base URL under the conventional Postman name
            // so `{{baseUrl}}/path` works in imported collections.
            vars.entry("baseUrl".to_string()).or_insert_with(|| env.base_url.clone());
            vars.entry("base_url".to_string()).or_insert_with(|| env.base_url.clone());
        }
        for (k, v) in &spec.variables {
            vars.insert(k.clone(), v.clone());
        }
        vars
    }

    /// Join the environment base URL with the request URL, unless the request
    /// already carries an absolute URL.
    pub fn resolve_url(spec: &RequestSpec, env: &ResolvedEnvironment) -> String {
        let vars = Self::merged_variables(spec, env);
        let raw = VarResolver::apply_vars(spec.url.trim(), &vars);
        let lower = raw.to_lowercase();

        let mut url = if lower.starts_with("http://") || lower.starts_with("https://") {
            raw
        } else if env.base_url.trim().is_empty() {
            raw
        } else {
            let base = VarResolver::apply_vars(env.base_url.trim(), &vars);
            let base = base.trim_end_matches('/');
            if raw.is_empty() {
                base.to_string()
            } else if raw.starts_with('/') {
                format!("{}{}", base, raw)
            } else {
                format!("{}/{}", base, raw)
            }
        };

        // Query parameters from the Params table.
        let mut pairs: Vec<(String, String)> = Vec::new();
        for p in &spec.params {
            if !p.enabled || p.key.trim().is_empty() {
                continue;
            }
            pairs.push((
                VarResolver::apply_vars(&p.key, &vars),
                VarResolver::apply_vars(&p.value, &vars),
            ));
        }
        if let AuthSpec::ApiKey { key, value, location } = &spec.auth {
            if location == "query" && !key.trim().is_empty() {
                pairs.push((
                    VarResolver::apply_vars(key, &vars),
                    VarResolver::apply_vars(value, &vars),
                ));
            }
        }

        if !pairs.is_empty() {
            let query = pairs
                .iter()
                .map(|(k, v)| format!("{}={}", url_encode(k), url_encode(v)))
                .collect::<Vec<_>>()
                .join("&");
            let sep = if url.contains('?') { '&' } else { '?' };
            url.push(sep);
            url.push_str(&query);
        }

        url
    }

    /// Headers the request will actually be sent with, after variable resolution
    /// and auth expansion. Hop-by-hop headers are dropped.
    fn resolve_headers(spec: &RequestSpec, env: &ResolvedEnvironment) -> Vec<HeaderPair> {
        let vars = Self::merged_variables(spec, env);
        let mut out: Vec<HeaderPair> = Vec::new();

        for h in &spec.headers {
            if !h.enabled || h.key.trim().is_empty() {
                continue;
            }
            if HOP_BY_HOP.contains(&h.key.trim().to_lowercase().as_str()) {
                continue;
            }
            out.push(HeaderPair {
                key: h.key.trim().to_string(),
                value: VarResolver::apply_vars(&h.value, &vars),
            });
        }

        match &spec.auth {
            AuthSpec::None => {}
            AuthSpec::Bearer { token } => {
                let token = VarResolver::apply_vars(token, &vars);
                if !token.trim().is_empty() {
                    out.push(HeaderPair {
                        key: "Authorization".to_string(),
                        value: format!("Bearer {}", token.trim()),
                    });
                }
            }
            AuthSpec::Basic { username, password } => {
                let u = VarResolver::apply_vars(username, &vars);
                let p = VarResolver::apply_vars(password, &vars);
                if !u.is_empty() || !p.is_empty() {
                    out.push(HeaderPair {
                        key: "Authorization".to_string(),
                        value: format!("Basic {}", b64(format!("{}:{}", u, p).as_bytes())),
                    });
                }
            }
            AuthSpec::ApiKey { key, value, location } => {
                if location != "query" && !key.trim().is_empty() {
                    out.push(HeaderPair {
                        key: VarResolver::apply_vars(key, &vars).trim().to_string(),
                        value: VarResolver::apply_vars(value, &vars),
                    });
                }
            }
        }

        out
    }

    fn resolve_body(spec: &RequestSpec, env: &ResolvedEnvironment) -> Option<(String, String)> {
        let vars = Self::merged_variables(spec, env);
        match &spec.body {
            BodySpec::None => None,
            BodySpec::Raw { content, content_type } => {
                if content.trim().is_empty() {
                    return None;
                }
                let resolved = VarResolver::apply_vars(content, &vars);
                let ct = if content_type.trim().is_empty() {
                    "application/json".to_string()
                } else {
                    content_type.trim().to_string()
                };
                Some((resolved, ct))
            }
        }
    }

    fn http_method(method: &str) -> reqwest::Method {
        match method.to_uppercase().as_str() {
            "POST" => reqwest::Method::POST,
            "PUT" => reqwest::Method::PUT,
            "DELETE" => reqwest::Method::DELETE,
            "PATCH" => reqwest::Method::PATCH,
            "HEAD" => reqwest::Method::HEAD,
            "OPTIONS" => reqwest::Method::OPTIONS,
            _ => reqwest::Method::GET,
        }
    }

    pub async fn execute(spec: &RequestSpec, env: &ResolvedEnvironment) -> ExecutedResponse {
        let method_name = spec.method.to_uppercase();
        let url = Self::resolve_url(spec, env);

        let lower = url.to_lowercase();
        if !lower.starts_with("http://") && !lower.starts_with("https://") {
            return ExecutedResponse::failure(
                &method_name,
                &url,
                0,
                if url.trim().is_empty() {
                    "Enter a request URL.".to_string()
                } else {
                    format!(
                        "URL must start with http:// or https:// (resolved to \"{}\"). \
                         Set an environment base URL or enter an absolute URL.",
                        url
                    )
                },
            );
        }

        let client = match reqwest::Client::builder().timeout(REQUEST_TIMEOUT).build() {
            Ok(c) => c,
            Err(e) => {
                return ExecutedResponse::failure(
                    &method_name,
                    &url,
                    0,
                    format!("Could not create HTTP client: {}", e),
                )
            }
        };

        let mut builder = client
            .request(Self::http_method(&method_name), &url)
            .header("Accept", "application/json, */*")
            .header("User-Agent", "Parallax/1.0 (+local dev proxy)");

        let headers = Self::resolve_headers(spec, env);
        let has_explicit_content_type = headers
            .iter()
            .any(|h| h.key.eq_ignore_ascii_case("content-type"));
        for h in &headers {
            builder = builder.header(&h.key, &h.value);
        }

        if let Some((body, content_type)) = Self::resolve_body(spec, env) {
            if !has_explicit_content_type {
                builder = builder.header("Content-Type", content_type);
            }
            builder = builder.body(body);
        }

        let start = Instant::now();
        match builder.send().await {
            Ok(resp) => {
                let status = resp.status().as_u16();
                let status_text = resp
                    .status()
                    .canonical_reason()
                    .unwrap_or_default()
                    .to_string();
                let content_type = resp
                    .headers()
                    .get(reqwest::header::CONTENT_TYPE)
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("")
                    .to_string();
                let resp_headers: Vec<HeaderPair> = resp
                    .headers()
                    .iter()
                    .map(|(k, v)| HeaderPair {
                        key: k.as_str().to_string(),
                        value: v.to_str().unwrap_or("").to_string(),
                    })
                    .collect();

                match resp.text().await {
                    Ok(body) => ExecutedResponse {
                        status,
                        status_text,
                        // Measured after the body is fully read, matching the
                        // reference proxy's end-to-end timing.
                        time_ms: start.elapsed().as_millis() as u64,
                        size_bytes: body.len(),
                        content_type,
                        headers: resp_headers,
                        body,
                        error: None,
                        resolved_url: url,
                        method: method_name,
                    },
                    Err(e) => ExecutedResponse {
                        status,
                        status_text,
                        time_ms: start.elapsed().as_millis() as u64,
                        size_bytes: 0,
                        content_type,
                        headers: resp_headers,
                        body: String::new(),
                        error: Some(format!("Failed to read response body: {}", e)),
                        resolved_url: url,
                        method: method_name,
                    },
                }
            }
            Err(e) => ExecutedResponse::failure(
                &method_name,
                &url,
                start.elapsed().as_millis() as u64,
                describe_reqwest_error(&e),
            ),
        }
    }

    /// Run both sides concurrently so latency numbers stay comparable.
    pub async fn execute_pair(
        left: (&RequestSpec, &ResolvedEnvironment),
        right: (&RequestSpec, &ResolvedEnvironment),
    ) -> (ExecutedResponse, ExecutedResponse) {
        tokio::join!(
            Self::execute(left.0, left.1),
            Self::execute(right.0, right.1)
        )
    }
}

fn describe_reqwest_error(e: &reqwest::Error) -> String {
    if e.is_timeout() {
        return "Request timed out after 30s.".to_string();
    }
    if e.is_connect() {
        return format!("Could not connect to host: {}", root_cause(e));
    }
    format!("Request failed: {}", root_cause(e))
}

fn root_cause(e: &reqwest::Error) -> String {
    let mut src: &dyn std::error::Error = e;
    while let Some(next) = src.source() {
        src = next;
    }
    src.to_string()
}

fn url_encode(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for b in s.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            b' ' => out.push_str("%20"),
            _ => out.push_str(&format!("%{:02X}", b)),
        }
    }
    out
}

/// Minimal base64 encoder for HTTP Basic auth; avoids a dependency for 20 lines.
mod base64_lite {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    pub fn encode(input: &[u8]) -> String {
        let mut out = String::with_capacity((input.len() + 2) / 3 * 4);
        for chunk in input.chunks(3) {
            let b0 = chunk[0] as u32;
            let b1 = *chunk.get(1).unwrap_or(&0) as u32;
            let b2 = *chunk.get(2).unwrap_or(&0) as u32;
            let n = (b0 << 16) | (b1 << 8) | b2;

            out.push(TABLE[(n >> 18) as usize & 63] as char);
            out.push(TABLE[(n >> 12) as usize & 63] as char);
            out.push(if chunk.len() > 1 {
                TABLE[(n >> 6) as usize & 63] as char
            } else {
                '='
            });
            out.push(if chunk.len() > 2 {
                TABLE[n as usize & 63] as char
            } else {
                '='
            });
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::request::KeyValue;

    fn env(base: &str) -> ResolvedEnvironment {
        let mut variables = HashMap::new();
        variables.insert("userId".to_string(), "42".to_string());
        variables.insert("token".to_string(), "sekret".to_string());
        ResolvedEnvironment {
            name: "Test".to_string(),
            base_url: base.to_string(),
            variables,
        }
    }

    fn spec(url: &str) -> RequestSpec {
        RequestSpec {
            url: url.to_string(),
            ..Default::default()
        }
    }

    #[test]
    fn joins_base_url_with_path() {
        let s = spec("/users/{{userId}}");
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com/")),
            "https://api.example.com/users/42"
        );
    }

    #[test]
    fn absolute_url_ignores_base_url() {
        let s = spec("https://other.test/thing");
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com")),
            "https://other.test/thing"
        );
    }

    #[test]
    fn base_url_variable_is_available_to_requests() {
        let s = spec("{{baseUrl}}/health");
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com")),
            "https://api.example.com/health"
        );
    }

    #[test]
    fn enabled_params_are_appended_and_encoded() {
        let mut s = spec("/search");
        s.params = vec![
            KeyValue { key: "q".into(), value: "hello world".into(), enabled: true, description: String::new() },
            KeyValue { key: "limit".into(), value: "50".into(), enabled: true, description: String::new() },
            KeyValue { key: "skip".into(), value: "1".into(), enabled: false, description: String::new() },
        ];
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com")),
            "https://api.example.com/search?q=hello%20world&limit=50"
        );
    }

    #[test]
    fn params_merge_into_an_existing_query_string() {
        let mut s = spec("/search?existing=1");
        s.params = vec![KeyValue {
            key: "q".into(),
            value: "x".into(),
            enabled: true,
            description: String::new(),
        }];
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com")),
            "https://api.example.com/search?existing=1&q=x"
        );
    }

    #[test]
    fn bearer_auth_becomes_an_authorization_header() {
        let mut s = spec("/x");
        s.auth = AuthSpec::Bearer { token: "{{token}}".into() };
        let headers = RequestEngine::resolve_headers(&s, &env("https://api.example.com"));
        assert_eq!(headers[0].key, "Authorization");
        assert_eq!(headers[0].value, "Bearer sekret");
    }

    #[test]
    fn basic_auth_is_base64_encoded() {
        let mut s = spec("/x");
        s.auth = AuthSpec::Basic { username: "aladdin".into(), password: "opensesame".into() };
        let headers = RequestEngine::resolve_headers(&s, &env(""));
        assert_eq!(headers[0].value, "Basic YWxhZGRpbjpvcGVuc2VzYW1l");
    }

    #[test]
    fn api_key_auth_can_target_header_or_query() {
        let mut s = spec("/x");
        s.auth = AuthSpec::ApiKey {
            key: "X-Api-Key".into(),
            value: "{{token}}".into(),
            location: "header".into(),
        };
        let headers = RequestEngine::resolve_headers(&s, &env("https://api.example.com"));
        assert_eq!(headers[0].key, "X-Api-Key");
        assert_eq!(headers[0].value, "sekret");

        s.auth = AuthSpec::ApiKey {
            key: "api_key".into(),
            value: "{{token}}".into(),
            location: "query".into(),
        };
        assert_eq!(
            RequestEngine::resolve_url(&s, &env("https://api.example.com")),
            "https://api.example.com/x?api_key=sekret"
        );
        assert!(RequestEngine::resolve_headers(&s, &env("https://api.example.com")).is_empty());
    }

    #[test]
    fn hop_by_hop_and_disabled_headers_are_dropped() {
        let mut s = spec("/x");
        s.headers = vec![
            KeyValue { key: "Host".into(), value: "evil.test".into(), enabled: true, description: String::new() },
            KeyValue { key: "X-Off".into(), value: "no".into(), enabled: false, description: String::new() },
            KeyValue { key: "X-Trace".into(), value: "{{userId}}".into(), enabled: true, description: String::new() },
        ];
        let headers = RequestEngine::resolve_headers(&s, &env(""));
        assert_eq!(headers.len(), 1);
        assert_eq!(headers[0].key, "X-Trace");
        assert_eq!(headers[0].value, "42");
    }

    #[test]
    fn raw_body_resolves_variables() {
        let mut s = spec("/x");
        s.body = BodySpec::Raw {
            content: "{\"user\":\"{{userId}}\"}".into(),
            content_type: String::new(),
        };
        let (body, ct) = RequestEngine::resolve_body(&s, &env("")).expect("body");
        assert_eq!(body, "{\"user\":\"42\"}");
        assert_eq!(ct, "application/json");
    }

    #[tokio::test]
    async fn relative_url_without_base_url_reports_a_usable_error() {
        let s = spec("/users");
        let resp = RequestEngine::execute(&s, &ResolvedEnvironment::default()).await;
        assert_eq!(resp.status, 0);
        assert!(resp.error.expect("error").contains("http://"));
    }
}
