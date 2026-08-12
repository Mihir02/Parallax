pub mod collections;
pub mod diff;
pub mod environments;
pub mod history;
pub mod requests;
pub mod sessions;

use crate::db::Db;
use axum::{
    routing::{delete, get, post},
    Router,
};
use tower_http::cors::{Any, CorsLayer};

pub fn create_router(db: Db) -> Router {
    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        .route(
            "/healthz",
            get(|| async { axum::Json(serde_json::json!({ "ok": true })) }),
        )
        // Request execution
        .route("/api/request/execute", post(requests::handle_execute_request))
        .route("/api/compare/requests", post(requests::handle_compare_requests))
        // Shared semantic diff
        .route("/api/diff/compare", post(diff::handle_diff_compare))
        // Collections
        .route("/api/collections", get(collections::handle_get_collections))
        .route(
            "/api/collections/import",
            post(collections::handle_import_collection),
        )
        .route(
            "/api/collections/:id",
            delete(collections::handle_delete_collection),
        )
        // Environments
        .route(
            "/api/environments",
            get(environments::handle_get_environments)
                .post(environments::handle_create_environment),
        )
        .route(
            "/api/environments/:id",
            axum::routing::put(environments::handle_update_environment)
                .delete(environments::handle_delete_environment),
        )
        // History
        .route(
            "/api/history",
            get(history::handle_get_history).post(history::handle_save_history),
        )
        .route(
            "/api/history/:id",
            get(history::handle_get_history_item).delete(history::handle_delete_history_item),
        )
        .route("/api/sessions", get(sessions::handle_get_sessions))
        .layer(cors)
        .with_state(db)
}
