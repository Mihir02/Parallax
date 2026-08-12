use crate::api::history::{self, HistoryRecord};
use crate::db::Db;
use crate::domain::diff_engine::{DiffEngine, DiffOptions};
use crate::models::diff::{CompareRequest, CompareResponse};
use axum::{extract::State, Json};

/// The one semantic-diff entry point. Quick JSON Compare posts raw documents
/// here; API comparison reuses `DiffEngine` directly after executing requests.
pub async fn handle_diff_compare(
    State(db): State<Db>,
    Json(payload): Json<CompareRequest>,
) -> Json<CompareResponse> {
    let options = DiffOptions {
        overrides: payload.overrides.clone(),
    };
    let diff_tree = DiffEngine::compute(&payload.left, &payload.right, &options);

    // Re-diffing after an array-strategy change must not create a new history
    // row, so persistence is opt-in per call.
    let history_id = if payload.save_to_history {
        let record = HistoryRecord {
            comparison_type: "JSON Compare".to_string(),
            source: "User Input".to_string(),
            left_label: payload.left_label.clone(),
            right_label: payload.right_label.clone(),
            added_count: diff_tree.agg.added,
            removed_count: diff_tree.agg.removed,
            modified_count: diff_tree.agg.modified,
            structural_count: diff_tree.agg.structural,
            left_json: payload.left_raw.clone().unwrap_or_else(|| {
                serde_json::to_string_pretty(&payload.left).unwrap_or_default()
            }),
            right_json: payload.right_raw.clone().unwrap_or_else(|| {
                serde_json::to_string_pretty(&payload.right).unwrap_or_default()
            }),
            array_strategy: history::strategy_label(&payload.overrides),
            overrides_json: serde_json::to_string(&payload.overrides).unwrap_or_default(),
            ..Default::default()
        };
        history::insert_logged(&db, record)
    } else {
        None
    };

    Json(CompareResponse {
        diff_tree,
        history_id,
    })
}
