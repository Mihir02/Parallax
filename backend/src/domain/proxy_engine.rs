use crate::domain::var_resolver::VarResolver;
use crate::models::request::{EndpointDefinition, EnvironmentConfig};
use crate::models::response::SingleResponseInfo;
use std::collections::HashMap;
use std::time::Instant;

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

pub struct ProxyEngine;

impl ProxyEngine {
    pub async fn execute_single(
        endpoint: &EndpointDefinition,
        env: &EnvironmentConfig,
        vars: &HashMap<String, String>,
    ) -> SingleResponseInfo {
        let raw_url = format!("{}{}{}", env.base_url.trim_end_matches('/'), endpoint.path, endpoint.query);
        let resolved_url = VarResolver::apply_vars(&raw_url, vars);

        if !resolved_url.to_lowercase().starts_with("http://")
            && !resolved_url.to_lowercase().starts_with("https://")
        {
            return SingleResponseInfo {
                status: 400,
                status_text: "Bad Request".to_string(),
                time_ms: 0,
                size_bytes: 0,
                content_type: "text/plain".to_string(),
                body: "".to_string(),
                error: Some("URL must start with http:// or https://".to_string()),
            };
        }

        let method = match endpoint.method.to_uppercase().as_str() {
            "POST" => reqwest::Method::POST,
            "PUT" => reqwest::Method::PUT,
            "DELETE" => reqwest::Method::DELETE,
            "PATCH" => reqwest::Method::PATCH,
            "HEAD" => reqwest::Method::HEAD,
            "OPTIONS" => reqwest::Method::OPTIONS,
            _ => reqwest::Method::GET,
        };

        let client = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .danger_accept_invalid_certs(true)
            .build()
            .unwrap_or_default();

        let mut req_builder = client.request(method, &resolved_url);
        req_builder = req_builder.header("Accept", "application/json, */*");
        req_builder = req_builder.header("User-Agent", "Parallax/1.0 (+local dev proxy)");

        for h in &endpoint.headers {
            let k_low = h.key.to_lowercase();
            if !HOP_BY_HOP.contains(&k_low.as_str()) && !h.key.is_empty() {
                let resolved_val = VarResolver::apply_vars(&h.value, vars);
                req_builder = req_builder.header(&h.key, &resolved_val);
            }
        }

        for h in &env.headers {
            let k_low = h.key.to_lowercase();
            if !HOP_BY_HOP.contains(&k_low.as_str()) && !h.key.is_empty() {
                let resolved_val = VarResolver::apply_vars(&h.value, vars);
                req_builder = req_builder.header(&h.key, &resolved_val);
            }
        }

        if let Some(body_raw) = &endpoint.body {
            if !body_raw.is_empty() {
                let resolved_body = VarResolver::apply_vars(body_raw, vars);
                req_builder = req_builder.body(resolved_body);
            }
        }

        let start = Instant::now();
        match req_builder.send().await {
            Ok(resp) => {
                let time_ms = start.elapsed().as_millis() as u64;
                let status = resp.status().as_u16();
                let status_text = resp.status().canonical_reason().unwrap_or("").to_string();
                let content_type = resp
                    .headers()
                    .get(reqwest::header::CONTENT_TYPE)
                    .and_then(|v| v.to_str().ok())
                    .unwrap_or("")
                    .to_string();

                match resp.text().await {
                    Ok(body_text) => SingleResponseInfo {
                        status,
                        status_text,
                        time_ms,
                        size_bytes: body_text.len(),
                        content_type,
                        body: body_text,
                        error: None,
                    },
                    Err(e) => SingleResponseInfo {
                        status,
                        status_text,
                        time_ms,
                        size_bytes: 0,
                        content_type,
                        body: "".to_string(),
                        error: Some(format!("Failed to read response body: {}", e)),
                    },
                }
            }
            Err(e) => {
                let time_ms = start.elapsed().as_millis() as u64;
                SingleResponseInfo {
                    status: 500,
                    status_text: "Proxy Error".to_string(),
                    time_ms,
                    size_bytes: 0,
                    content_type: "text/plain".to_string(),
                    body: "".to_string(),
                    error: Some(format!("HTTP request error: {}", e)),
                }
            }
        }
    }

    pub async fn execute_dual(
        endpoint: &EndpointDefinition,
        env_a: &EnvironmentConfig,
        env_b: &EnvironmentConfig,
        vars: &HashMap<String, String>,
    ) -> (SingleResponseInfo, SingleResponseInfo) {
        tokio::join!(
            Self::execute_single(endpoint, env_a, vars),
            Self::execute_single(endpoint, env_b, vars)
        )
    }
}
