use crate::domain::diff_engine::{DiffEngine, DiffOptions};
use crate::models::diff::{CompareRequest, CompareResponse};
use axum::Json;

pub async fn handle_diff_compare(Json(payload): Json<CompareRequest>) -> Json<CompareResponse> {
    let options = DiffOptions {
        overrides: payload.overrides,
    };
    let diff_tree = DiffEngine::compute(&payload.left, &payload.right, &options);
    Json(CompareResponse { diff_tree })
}
