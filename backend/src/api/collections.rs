use crate::db::Db;
use crate::domain::postman_parser::PostmanParser;
use crate::models::collection::{Collection, ImportCollectionRequest};
use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use rusqlite::Connection;
use serde_json::json;

type ApiError = (StatusCode, Json<serde_json::Value>);

fn db_error(e: impl std::fmt::Display) -> ApiError {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "error": e.to_string() })),
    )
}

fn read_all(conn: &Connection) -> rusqlite::Result<Vec<Collection>> {
    let mut stmt =
        conn.prepare("SELECT json_content FROM collections ORDER BY created_at ASC")?;
    let rows = stmt.query_map([], |row| row.get::<_, String>(0))?;

    let mut out = Vec::new();
    for raw in rows {
        // A row that fails to deserialize (written by an older schema) is
        // skipped rather than failing the whole listing.
        if let Ok(c) = serde_json::from_str::<Collection>(&raw?) {
            out.push(c);
        }
    }
    Ok(out)
}

pub async fn handle_get_collections(
    State(db): State<Db>,
) -> Result<Json<Vec<Collection>>, ApiError> {
    let cols = db.with_conn(|conn| read_all(conn)).map_err(db_error)?;
    Ok(Json(cols))
}

/// Parse a Postman v2.x collection and persist it so the sidebar tree survives
/// a reload.
pub async fn handle_import_collection(
    State(db): State<Db>,
    Json(payload): Json<ImportCollectionRequest>,
) -> Result<Json<Collection>, ApiError> {
    let collection = PostmanParser::parse(&payload.content)
        .map_err(|e| (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))))?;

    let content = serde_json::to_string(&collection).map_err(db_error)?;
    let now = Utc::now().to_rfc3339();

    db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO collections (id, name, json_content, created_at) VALUES (?1, ?2, ?3, ?4)",
            rusqlite::params![&collection.id, &collection.name, &content, &now],
        )
    })
    .map_err(db_error)?;

    Ok(Json(collection))
}

pub async fn handle_delete_collection(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let deleted = db
        .with_conn(|conn| conn.execute("DELETE FROM collections WHERE id = ?1", [&id]))
        .map_err(db_error)?;

    if deleted == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No collection with id {}", id) })),
        ));
    }
    Ok(Json(json!({ "deleted": id })))
}
