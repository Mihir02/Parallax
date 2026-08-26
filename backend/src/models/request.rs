use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeaderPair {
    pub key: String,
    pub value: String,
}

fn default_enabled() -> bool {
    true
}

/// A row in the Params / Headers tables of the request editor.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct KeyValue {
    pub key: String,
    #[serde(default)]
    pub value: String,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    #[serde(default)]
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case", tag = "type")]
pub enum AuthSpec {
    #[default]
    None,
    Bearer {
        #[serde(default)]
        token: String,
    },
    Basic {
        #[serde(default)]
        username: String,
        #[serde(default)]
        password: String,
    },
    ApiKey {
        #[serde(default)]
        key: String,
        #[serde(default)]
        value: String,
        /// "header" or "query"
        #[serde(default = "default_api_key_location")]
        location: String,
    },
}

fn default_api_key_location() -> String {
    "header".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "snake_case", tag = "mode")]
pub enum BodySpec {
    #[default]
    None,
    Raw {
        #[serde(default)]
        content: String,
        #[serde(default)]
        content_type: String,
    },
}

/// Everything the request editor can express, for one side of a comparison
/// or for a standalone request.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RequestSpec {
    #[serde(default = "default_method")]
    pub method: String,
    /// Either an absolute URL, or a path appended to the environment base URL.
    /// May contain `{{variable}}` placeholders.
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub params: Vec<KeyValue>,
    #[serde(default)]
    pub headers: Vec<KeyValue>,
    #[serde(default)]
    pub auth: AuthSpec,
    #[serde(default)]
    pub body: BodySpec,
    /// Environment to resolve base URL and variables from.
    #[serde(default)]
    pub environment_id: Option<String>,
    /// Ad-hoc variable overrides layered on top of the environment's variables.
    #[serde(default)]
    pub variables: HashMap<String, String>,
    /// Display label used by comparison history (e.g. "Production v2").
    #[serde(default)]
    pub label: String,
    /// Postman-style scripts. Executed by the frontend sandbox; carried here so
    /// they survive history round-trips and collection saves.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub pre_request_script: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub test_script: String,
}

fn default_method() -> String {
    "GET".to_string()
}

impl Default for RequestSpec {
    fn default() -> Self {
        Self {
            method: default_method(),
            url: String::new(),
            params: Vec::new(),
            headers: Vec::new(),
            auth: AuthSpec::None,
            body: BodySpec::None,
            environment_id: None,
            variables: HashMap::new(),
            label: String::new(),
            pre_request_script: String::new(),
            test_script: String::new(),
        }
    }
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Deserialize)]
pub struct ExecuteRequestPayload {
    pub request: RequestSpec,
    /// Where the send originated ("editor" | "multi_window"), for the request log.
    #[serde(default)]
    pub source: Option<String>,
    /// When false the send is not written to the local request log — used by
    /// cloud mode, where the frontend persists history to Supabase instead.
    #[serde(default = "default_true")]
    pub log: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CompareRequestsPayload {
    pub left: RequestSpec,
    pub right: RequestSpec,
    #[serde(default)]
    pub left_label: Option<String>,
    #[serde(default)]
    pub right_label: Option<String>,
    #[serde(default)]
    pub overrides: HashMap<String, String>,
    /// When false the execution is not written to history.
    #[serde(default = "default_enabled")]
    pub save_to_history: bool,
}
