use crate::models::request::HeaderPair;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CollectionEndpoint {
    pub id: usize,
    pub name: String,
    pub method: String,
    pub path: String,
    pub query: String,
    pub headers: Vec<HeaderPair>,
    pub body: Option<String>,
    pub folder: String,
    /// Postman-style scripts (frontend executes them; imported from Postman's
    /// `event` blocks when present).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub pre_request_script: String,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub test_script: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub endpoints: Vec<CollectionEndpoint>,
    pub vars: HashMap<String, String>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct ImportCollectionRequest {
    pub content: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateCollectionPayload {
    pub name: String,
}
