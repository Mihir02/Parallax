use serde::{Deserialize, Serialize};

fn default_enabled() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnvVariable {
    pub key: String,
    #[serde(default)]
    pub value: String,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
    #[serde(default)]
    pub secret: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EnvironmentEntity {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub is_default: bool,
    #[serde(default)]
    pub variables: Vec<EnvVariable>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpsertEnvironmentPayload {
    pub name: String,
    #[serde(default)]
    pub base_url: String,
    #[serde(default)]
    pub is_default: bool,
    #[serde(default)]
    pub variables: Vec<EnvVariable>,
}
