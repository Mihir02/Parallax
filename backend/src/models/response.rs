use crate::models::diff::DiffNode;
use crate::models::request::HeaderPair;
use serde::{Deserialize, Serialize};

/// The result of executing one request.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecutedResponse {
    pub status: u16,
    pub status_text: String,
    pub time_ms: u64,
    pub size_bytes: usize,
    pub content_type: String,
    #[serde(default)]
    pub headers: Vec<HeaderPair>,
    pub body: String,
    pub error: Option<String>,
    /// The URL actually requested, after variable and base-URL resolution.
    #[serde(default)]
    pub resolved_url: String,
    #[serde(default)]
    pub method: String,
}

impl ExecutedResponse {
    pub fn failure(method: &str, resolved_url: &str, time_ms: u64, error: String) -> Self {
        Self {
            status: 0,
            status_text: String::new(),
            time_ms,
            size_bytes: 0,
            content_type: String::new(),
            headers: Vec::new(),
            body: String::new(),
            error: Some(error),
            resolved_url: resolved_url.to_string(),
            method: method.to_string(),
        }
    }

    /// A response is usable as diff input only when it arrived and parses as JSON.
    pub fn json_body(&self) -> Option<serde_json::Value> {
        if self.error.is_some() {
            return None;
        }
        serde_json::from_str(&self.body).ok()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExecuteRequestResponse {
    pub execution_id: String,
    pub response: ExecutedResponse,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompareRequestsResponse {
    pub execution_id: String,
    pub left: ExecutedResponse,
    pub right: ExecutedResponse,
    pub left_label: String,
    pub right_label: String,
    pub diff_tree: Option<DiffNode>,
    /// Why a diff could not be produced, when `diff_tree` is None.
    pub diff_error: Option<String>,
    /// History row id, when the execution was persisted.
    pub history_id: Option<String>,
}
