use crate::db::Db;
use crate::domain::diff_engine::{DiffEngine, DiffOptions};
use crate::domain::proxy_engine::ProxyEngine;
use crate::models::request::ProxyExecuteRequest;
use crate::models::response::ProxyExecuteResponse;
use axum::{extract::State, Json};
use chrono::Utc;
use serde_json::Value;
use uuid::Uuid;

pub async fn handle_proxy_execute(
    State(db): State<Db>,
    Json(payload): Json<ProxyExecuteRequest>,
) -> Json<ProxyExecuteResponse> {
    let (resp_a, resp_b) = ProxyEngine::execute_dual(
        &payload.endpoint,
        &payload.env_a,
        &payload.env_b,
        &payload.variables,
    )
    .await;

    let diff_tree = if resp_a.error.is_none() && resp_b.error.is_none() {
        let json_a: Result<Value, _> = serde_json::from_str(&resp_a.body);
        let json_b: Result<Value, _> = serde_json::from_str(&resp_b.body);

        match (json_a, json_b) {
            (Ok(val_a), Ok(val_b)) => {
                let options = DiffOptions {
                    overrides: payload.key_overrides.clone(),
                };
                Some(DiffEngine::compute(&val_a, &val_b, &options))
            }
            _ => None,
        }
    } else {
        None
    };

    let exec_id = format!("exec_{}", Uuid::new_v4().simple());
    let response = ProxyExecuteResponse {
        execution_id: exec_id.clone(),
        env_a_response: resp_a.clone(),
        env_b_response: resp_b.clone(),
        diff_tree: diff_tree.clone(),
    };

    let (added, removed, modified, structural) = if let Some(ref dt) = diff_tree {
        (dt.agg.added, dt.agg.removed, dt.agg.modified, dt.agg.structural)
    } else {
        (0, 0, 0, 0)
    };

    let req_json = serde_json::to_string(&payload).unwrap_or_default();
    let resp_json = serde_json::to_string(&response).unwrap_or_default();
    let now = Utc::now().to_rfc3339();

    let _ = db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO history (
                id, created_at, endpoint_name, method, path, env_a_name, env_b_name,
                status_a, status_b, time_a_ms, time_b_ms, added_count, removed_count,
                modified_count, structural_count, request_json, response_json
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
            rusqlite::params![
                &exec_id,
                &now,
                &payload.endpoint.path,
                &payload.endpoint.method,
                &payload.endpoint.path,
                &payload.env_a.name,
                &payload.env_b.name,
                resp_a.status as i64,
                resp_b.status as i64,
                resp_a.time_ms as i64,
                resp_b.time_ms as i64,
                added as i64,
                removed as i64,
                modified as i64,
                structural as i64,
                &req_json,
                &resp_json,
            ],
        )
    });

    Json(response)
}
