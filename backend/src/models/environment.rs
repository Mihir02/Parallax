use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnvironmentEntity {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub is_default: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VariableEntity {
    pub id: String,
    pub env_id: String,
    pub key: String,
    pub value: String,
    pub is_secret: bool,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateEnvironmentPayload {
    pub name: String,
    pub base_url: String,
}
