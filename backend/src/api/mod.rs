pub mod collections;
pub mod diff;
pub mod environments;
pub mod history;
pub mod proxy;
pub mod sessions;

use crate::db::Db;
use axum::{
    routing::{get, post},
    Router,
};
use tower_http::cors::{Any, CorsLayer};

pub fn create_router(db: Db) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        .route("/healthz", get(|| async { axum::Json(serde_json::json!({ "ok": true })) }))
        .route("/api/proxy/execute", post(proxy::handle_proxy_execute))
        .route("/api/diff/compare", post(diff::handle_diff_compare))
        .route("/api/collections/import", post(collections::handle_import_collection))
        .route(
            "/api/environments",
            get(environments::handle_get_environments).post(environments::handle_create_environment),
        )
        .route(
            "/api/history",
            get(history::handle_get_history).post(history::handle_save_history),
        )
        .route("/api/sessions", get(sessions::handle_get_sessions))
        .layer(cors)
        .with_state(db)
}
