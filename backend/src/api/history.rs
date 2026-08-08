use crate::db::Db;
use axum::{extract::State, Json};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

fn default_type() -> String { "API Compare".to_string() }
fn default_source() -> String { "API Response".to_string() }
fn default_left_label() -> String { "Left Input".to_string() }
fn default_right_label() -> String { "Right Input".to_string() }
fn default_strategy() -> String { "Auto".to_string() }

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HistoryItem {
    pub id: String,
    pub created_at: String,
    #[serde(default = "default_type")]
    pub comparison_type: String,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub endpoint_name: String,
    #[serde(default)]
    pub method: String,
    #[serde(default)]
    pub path: String,
    #[serde(default = "default_left_label")]
    pub left_label: String,
    #[serde(default = "default_right_label")]
    pub right_label: String,
    #[serde(default)]
    pub env_a_name: String,
    #[serde(default)]
    pub env_b_name: String,
    #[serde(default)]
    pub status_a: u16,
    #[serde(default)]
    pub status_b: u16,
    #[serde(default)]
    pub time_a_ms: u64,
    #[serde(default)]
    pub time_b_ms: u64,
    #[serde(default)]
    pub added_count: usize,
    #[serde(default)]
    pub removed_count: usize,
    #[serde(default)]
    pub modified_count: usize,
    #[serde(default)]
    pub structural_count: usize,
    #[serde(default)]
    pub left_json: String,
    #[serde(default)]
    pub right_json: String,
    #[serde(default = "default_strategy")]
    pub array_strategy: String,
}

#[derive(Debug, Deserialize)]
pub struct CreateHistoryPayload {
    #[serde(default = "default_type")]
    pub comparison_type: String,
    #[serde(default = "default_source")]
    pub source: String,
    #[serde(default)]
    pub endpoint_name: String,
    #[serde(default)]
    pub method: String,
    #[serde(default)]
    pub path: String,
    #[serde(default = "default_left_label")]
    pub left_label: String,
    #[serde(default = "default_right_label")]
    pub right_label: String,
    #[serde(default)]
    pub env_a_name: String,
    #[serde(default)]
    pub env_b_name: String,
    #[serde(default)]
    pub status_a: u16,
    #[serde(default)]
    pub status_b: u16,
    #[serde(default)]
    pub time_a_ms: u64,
    #[serde(default)]
    pub time_b_ms: u64,
    #[serde(default)]
    pub added_count: usize,
    #[serde(default)]
    pub removed_count: usize,
    #[serde(default)]
    pub modified_count: usize,
    #[serde(default)]
    pub structural_count: usize,
    #[serde(default)]
    pub left_json: String,
    #[serde(default)]
    pub right_json: String,
    #[serde(default = "default_strategy")]
    pub array_strategy: String,
}

pub async fn handle_get_history(State(db): State<Db>) -> Json<Vec<HistoryItem>> {
    let history = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, created_at, comparison_type, source, endpoint_name, method, path,
                        left_label, right_label, env_a_name, env_b_name, status_a, status_b,
                        time_a_ms, time_b_ms, added_count, removed_count, modified_count,
                        structural_count, left_json, right_json, array_strategy
                 FROM history ORDER BY created_at DESC LIMIT 100",
            )?;
            let rows = stmt.query_map([], |row| {
                Ok(HistoryItem {
                    id: row.get::<_, Option<String>>(0)?.unwrap_or_default(),
                    created_at: row.get::<_, Option<String>>(1)?.unwrap_or_default(),
                    comparison_type: row.get::<_, Option<String>>(2)?.unwrap_or_else(|| "API Compare".to_string()),
                    source: row.get::<_, Option<String>>(3)?.unwrap_or_else(|| "API Response".to_string()),
                    endpoint_name: row.get::<_, Option<String>>(4)?.unwrap_or_default(),
                    method: row.get::<_, Option<String>>(5)?.unwrap_or_default(),
                    path: row.get::<_, Option<String>>(6)?.unwrap_or_default(),
                    left_label: row.get::<_, Option<String>>(7)?.unwrap_or_else(|| "Left Input".to_string()),
                    right_label: row.get::<_, Option<String>>(8)?.unwrap_or_else(|| "Right Input".to_string()),
                    env_a_name: row.get::<_, Option<String>>(9)?.unwrap_or_default(),
                    env_b_name: row.get::<_, Option<String>>(10)?.unwrap_or_default(),
                    status_a: row.get::<_, Option<i64>>(11)?.unwrap_or(0) as u16,
                    status_b: row.get::<_, Option<i64>>(12)?.unwrap_or(0) as u16,
                    time_a_ms: row.get::<_, Option<i64>>(13)?.unwrap_or(0) as u64,
                    time_b_ms: row.get::<_, Option<i64>>(14)?.unwrap_or(0) as u64,
                    added_count: row.get::<_, Option<i64>>(15)?.unwrap_or(0) as usize,
                    removed_count: row.get::<_, Option<i64>>(16)?.unwrap_or(0) as usize,
                    modified_count: row.get::<_, Option<i64>>(17)?.unwrap_or(0) as usize,
                    structural_count: row.get::<_, Option<i64>>(18)?.unwrap_or(0) as usize,
                    left_json: row.get::<_, Option<String>>(19)?.unwrap_or_default(),
                    right_json: row.get::<_, Option<String>>(20)?.unwrap_or_default(),
                    array_strategy: row.get::<_, Option<String>>(21)?.unwrap_or_else(|| "Auto".to_string()),
                })
            })?;
            let mut list = Vec::new();
            for r in rows {
                match r {
                    Ok(item) => list.push(item),
                    Err(e) => eprintln!("[DB GET HISTORY ERROR] Failed row mapping: {:?}", e),
                }
            }
            Ok(list)
        })
        .unwrap_or_else(|e| {
            eprintln!("[DB GET HISTORY CONN ERROR] {:?}", e);
            Vec::new()
        });

    Json(history)
}

pub async fn handle_save_history(
    State(db): State<Db>,
    Json(payload): Json<CreateHistoryPayload>,
) -> Json<HistoryItem> {
    let item_id = format!("hist_{}", Uuid::new_v4().simple());
    let now = Utc::now().to_rfc3339();

    let item = HistoryItem {
        id: item_id.clone(),
        created_at: now.clone(),
        comparison_type: payload.comparison_type,
        source: payload.source,
        endpoint_name: payload.endpoint_name,
        method: payload.method,
        path: payload.path,
        left_label: payload.left_label,
        right_label: payload.right_label,
        env_a_name: payload.env_a_name,
        env_b_name: payload.env_b_name,
        status_a: payload.status_a,
        status_b: payload.status_b,
        time_a_ms: payload.time_a_ms,
        time_b_ms: payload.time_b_ms,
        added_count: payload.added_count,
        removed_count: payload.removed_count,
        modified_count: payload.modified_count,
        structural_count: payload.structural_count,
        left_json: payload.left_json,
        right_json: payload.right_json,
        array_strategy: payload.array_strategy,
    };

    let res = db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO history (
                id, created_at, comparison_type, source, endpoint_name, method, path,
                left_label, right_label, env_a_name, env_b_name, status_a, status_b,
                time_a_ms, time_b_ms, added_count, removed_count, modified_count,
                structural_count, left_json, right_json, array_strategy, request_json, response_json
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22, ?23, ?24)",
            rusqlite::params![
                &item.id,
                &item.created_at,
                &item.comparison_type,
                &item.source,
                &item.endpoint_name,
                &item.method,
                &item.path,
                &item.left_label,
                &item.right_label,
                &item.env_a_name,
                &item.env_b_name,
                item.status_a as i64,
                item.status_b as i64,
                item.time_a_ms as i64,
                item.time_b_ms as i64,
                item.added_count as i64,
                item.removed_count as i64,
                item.modified_count as i64,
                item.structural_count as i64,
                &item.left_json,
                &item.right_json,
                &item.array_strategy,
                "",
                "",
            ],
        )
    });

    if let Err(e) = res {
        eprintln!("[DB SAVE HISTORY ERROR] Failed to save history item: {:?}", e);
    }

    Json(item)
}
