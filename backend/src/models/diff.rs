use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum DiffKind {
    Value,
    Object,
    Array,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum DiffStatus {
    Unchanged,
    Added,
    Removed,
    Modified,
    TypeChanged,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq)]
pub struct AggregatedChanges {
    pub added: usize,
    pub removed: usize,
    pub modified: usize,
    pub structural: usize,
}

impl AggregatedChanges {
    pub fn is_empty(&self) -> bool {
        self.added == 0 && self.removed == 0 && self.modified == 0 && self.structural == 0
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct CandidateKeyInfo {
    pub key: String,
    pub score: f64,
    pub confidence: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ArrayMatchInfo {
    pub method: String, // "key" | "similarity" | "position" | "value"
    pub key: Option<String>,
    pub confidence: u32,
    pub candidates: Vec<CandidateKeyInfo>,
    pub manual: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DiffNode {
    pub id: String,
    pub key: String,
    pub kind: DiffKind,
    pub status: DiffStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub left: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub right: Option<serde_json::Value>,
    pub children: Vec<DiffNode>,
    pub agg: AggregatedChanges,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub moved: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub match_score: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub low_confidence: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub r#match: Option<ArrayMatchInfo>,
}

fn default_left_label() -> String {
    "Left Input".to_string()
}
fn default_right_label() -> String {
    "Right Input".to_string()
}

#[derive(Debug, Clone, Deserialize)]
pub struct CompareRequest {
    pub left: serde_json::Value,
    pub right: serde_json::Value,
    #[serde(default)]
    pub overrides: HashMap<String, String>,
    #[serde(default = "default_left_label")]
    pub left_label: String,
    #[serde(default = "default_right_label")]
    pub right_label: String,
    /// Original editor text, preserved verbatim so History restores exactly
    /// what the user typed rather than a re-serialized document.
    #[serde(default)]
    pub left_raw: Option<String>,
    #[serde(default)]
    pub right_raw: Option<String>,
    #[serde(default)]
    pub save_to_history: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct CompareResponse {
    pub diff_tree: DiffNode,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub history_id: Option<String>,
}
