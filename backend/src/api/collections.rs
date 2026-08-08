use crate::domain::postman_parser::PostmanParser;
use crate::models::collection::{Collection, ImportCollectionRequest};
use axum::http::StatusCode;
use axum::Json;
use serde_json::json;

pub async fn handle_import_collection(
    Json(payload): Json<ImportCollectionRequest>,
) -> Result<Json<Collection>, (StatusCode, Json<serde_json::Value>)> {
    match PostmanParser::parse(&payload.content) {
        Ok(col) => Ok(Json(col)),
        Err(e) => Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": e })),
        )),
    }
}
