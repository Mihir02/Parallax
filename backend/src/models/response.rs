use crate::models::diff::DiffNode;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SingleResponseInfo {
    pub status: u16,
    pub status_text: String,
    pub time_ms: u64,
    pub size_bytes: usize,
    pub content_type: String,
    pub body: String,
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProxyExecuteResponse {
    pub execution_id: String,
    pub env_a_response: SingleResponseInfo,
    pub env_b_response: SingleResponseInfo,
    pub diff_tree: Option<DiffNode>,
}
