use crate::db::Db;
use crate::domain::postman_parser::PostmanParser;
use crate::models::collection::{Collection, CreateCollectionPayload, ImportCollectionRequest};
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

/// Parse a Postman v2.x collection WITHOUT persisting — cloud mode stores the
/// result in Supabase from the frontend.
pub async fn handle_parse_collection(
    Json(payload): Json<ImportCollectionRequest>,
) -> Result<Json<Collection>, ApiError> {
    let collection = PostmanParser::parse(&payload.content)
        .map_err(|e| (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))))?;
    Ok(Json(collection))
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

/// Create an empty collection to save editor requests into.
pub async fn handle_create_collection(
    State(db): State<Db>,
    Json(payload): Json<CreateCollectionPayload>,
) -> Result<Json<Collection>, ApiError> {
    if payload.name.trim().is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Collection name is required." })),
        ));
    }

    let collection = Collection {
        id: format!("col_{}", uuid::Uuid::new_v4().simple()),
        name: payload.name.trim().to_string(),
        endpoints: Vec::new(),
        vars: Default::default(),
    };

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

/// Replace a collection wholesale. Collections are stored as one JSON blob, so
/// whole-document replace is the natural update primitive; the frontend store
/// serializes all mutations through this endpoint.
pub async fn handle_update_collection(
    State(db): State<Db>,
    Path(id): Path<String>,
    Json(collection): Json<Collection>,
) -> Result<Json<Collection>, ApiError> {
    if collection.id != id {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Collection id in body does not match the URL." })),
        ));
    }

    let content = serde_json::to_string(&collection).map_err(db_error)?;
    let updated = db
        .with_conn(|conn| {
            conn.execute(
                "UPDATE collections SET name = ?1, json_content = ?2 WHERE id = ?3",
                rusqlite::params![&collection.name, &content, &id],
            )
        })
        .map_err(db_error)?;

    if updated == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No collection with id {}", id) })),
        ));
    }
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
