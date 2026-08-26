use crate::api::environments::load_environment;
use crate::api::history::{self, HistoryRecord};
use crate::api::request_history::{self, RequestHistoryRecord};
use crate::db::Db;
use crate::domain::diff_engine::{DiffEngine, DiffOptions};
use crate::domain::request_engine::{RequestEngine, ResolvedEnvironment};
use crate::models::request::{CompareRequestsPayload, ExecuteRequestPayload, RequestSpec};
use crate::models::response::{
    CompareRequestsResponse, ExecuteRequestResponse, ExecutedResponse,
};
use axum::{extract::State, Json};
use uuid::Uuid;

fn environment_for(db: &Db, spec: &RequestSpec) -> ResolvedEnvironment {
    load_environment(db, spec.environment_id.as_deref())
        .as_ref()
        .map(ResolvedEnvironment::from)
        .unwrap_or_default()
}

/// Execute a single request — the "Send" button in the request editor.
/// Every send is recorded in the request log; comparisons are NOT logged here
/// (they run through handle_compare_requests and land in comparison history).
pub async fn handle_execute_request(
    State(db): State<Db>,
    Json(payload): Json<ExecuteRequestPayload>,
) -> Json<ExecuteRequestResponse> {
    let env = environment_for(&db, &payload.request);
    let response = RequestEngine::execute(&payload.request, &env).await;

    if !payload.log {
        return Json(ExecuteRequestResponse {
            execution_id: format!("exec_{}", Uuid::new_v4().simple()),
            response,
        });
    }

    request_history::insert_logged(
        &db,
        RequestHistoryRecord {
            method: response.method.clone(),
            url: response.resolved_url.clone(),
            status: response.status,
            status_text: response.status_text.clone(),
            time_ms: response.time_ms,
            size_bytes: response.size_bytes as u64,
            content_type: response.content_type.clone(),
            env_id: payload.request.environment_id.clone().unwrap_or_default(),
            env_name: env.name.clone(),
            source: payload
                .source
                .clone()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| "editor".to_string()),
            error: response.error.clone(),
            request_json: serde_json::to_string(&payload.request).unwrap_or_default(),
            response_body: response.body.clone(),
            response_headers_json: serde_json::to_string(&response.headers)
                .unwrap_or_else(|_| "[]".to_string()),
        },
    );

    Json(ExecuteRequestResponse {
        execution_id: format!("exec_{}", Uuid::new_v4().simple()),
        response,
    })
}

/// Why two responses could not be diffed, phrased for the response pane.
fn diff_blocker(side: &str, label: &str, resp: &ExecutedResponse) -> Option<String> {
    if let Some(err) = &resp.error {
        return Some(format!("{} ({}) did not complete: {}", side, label, err));
    }
    if resp.body.trim().is_empty() {
        return Some(format!("{} ({}) returned an empty body.", side, label));
    }
    if resp.json_body().is_none() {
        return Some(format!(
            "{} ({}) returned {}, which is not valid JSON — semantic diff needs JSON on both sides.",
            side,
            label,
            if resp.content_type.is_empty() {
                "a non-JSON payload".to_string()
            } else {
                resp.content_type.clone()
            }
        ));
    }
    None
}

/// Execute both sides of a multi-window comparison and diff them through the
/// same engine Quick JSON Compare uses.
pub async fn handle_compare_requests(
    State(db): State<Db>,
    Json(payload): Json<CompareRequestsPayload>,
) -> Json<CompareRequestsResponse> {
    let env_left = environment_for(&db, &payload.left);
    let env_right = environment_for(&db, &payload.right);

    let left_label = payload
        .left_label
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| Some(payload.left.label.clone()).filter(|s| !s.trim().is_empty()))
        .unwrap_or_else(|| {
            if env_left.name.is_empty() {
                "Request A".to_string()
            } else {
                env_left.name.clone()
            }
        });
    let right_label = payload
        .right_label
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| Some(payload.right.label.clone()).filter(|s| !s.trim().is_empty()))
        .unwrap_or_else(|| {
            if env_right.name.is_empty() {
                "Request B".to_string()
            } else {
                env_right.name.clone()
            }
        });

    let (left, right) = RequestEngine::execute_pair(
        (&payload.left, &env_left),
        (&payload.right, &env_right),
    )
    .await;

    let blocker = diff_blocker("Request A", &left_label, &left)
        .or_else(|| diff_blocker("Request B", &right_label, &right));

    let diff_tree = match (&blocker, left.json_body(), right.json_body()) {
        (None, Some(a), Some(b)) => Some(DiffEngine::compute(
            &a,
            &b,
            &DiffOptions {
                overrides: payload.overrides.clone(),
            },
        )),
        _ => None,
    };

    let execution_id = format!("exec_{}", Uuid::new_v4().simple());

    let history_id = if payload.save_to_history {
        let agg = diff_tree.as_ref().map(|d| d.agg.clone()).unwrap_or_default();
        let record = HistoryRecord {
            comparison_type: "API Compare".to_string(),
            source: "API Response".to_string(),
            endpoint_name: left.resolved_url.clone(),
            method: payload.left.method.to_uppercase(),
            path: left.resolved_url.clone(),
            left_label: left_label.clone(),
            right_label: right_label.clone(),
            env_a_name: env_left.name.clone(),
            env_b_name: env_right.name.clone(),
            status_a: left.status,
            status_b: right.status,
            time_a_ms: left.time_ms,
            time_b_ms: right.time_ms,
            added_count: agg.added,
            removed_count: agg.removed,
            modified_count: agg.modified,
            structural_count: agg.structural,
            left_json: left.body.clone(),
            right_json: right.body.clone(),
            array_strategy: history::strategy_label(&payload.overrides),
            overrides_json: serde_json::to_string(&payload.overrides).unwrap_or_default(),
            left_request_json: serde_json::to_string(&payload.left).unwrap_or_default(),
            right_request_json: serde_json::to_string(&payload.right).unwrap_or_default(),
        };
        history::insert_logged(&db, record)
    } else {
        None
    };

    Json(CompareRequestsResponse {
        execution_id,
        left,
        right,
        left_label,
        right_label,
        diff_tree,
        diff_error: blocker,
        history_id,
    })
}
