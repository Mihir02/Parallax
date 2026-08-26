use crate::db::Db;
use crate::domain::postman_env_parser::PostmanEnvParser;
use crate::models::environment::{EnvVariable, EnvironmentEntity, UpsertEnvironmentPayload};
use serde::Deserialize;
use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use rusqlite::Connection;
use serde_json::json;
use uuid::Uuid;

type ApiError = (StatusCode, Json<serde_json::Value>);

fn db_error(e: impl std::fmt::Display) -> ApiError {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "error": e.to_string() })),
    )
}

fn parse_variables(raw: &str) -> Vec<EnvVariable> {
    serde_json::from_str(raw).unwrap_or_default()
}

fn read_all(conn: &Connection) -> rusqlite::Result<Vec<EnvironmentEntity>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, base_url, is_default, variables_json, created_at
         FROM environments ORDER BY is_default DESC, created_at ASC",
    )?;
    let rows = stmt.query_map([], |row| {
        Ok(EnvironmentEntity {
            id: row.get(0)?,
            name: row.get(1)?,
            base_url: row.get(2)?,
            is_default: row.get::<_, i64>(3)? != 0,
            variables: parse_variables(&row.get::<_, String>(4)?),
            created_at: row.get(5)?,
        })
    })?;
    rows.collect()
}

fn read_one(conn: &Connection, id: &str) -> rusqlite::Result<Option<EnvironmentEntity>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, base_url, is_default, variables_json, created_at
         FROM environments WHERE id = ?1",
    )?;
    let mut rows = stmt.query_map([id], |row| {
        Ok(EnvironmentEntity {
            id: row.get(0)?,
            name: row.get(1)?,
            base_url: row.get(2)?,
            is_default: row.get::<_, i64>(3)? != 0,
            variables: parse_variables(&row.get::<_, String>(4)?),
            created_at: row.get(5)?,
        })
    })?;
    rows.next().transpose()
}

/// Look up an environment for request execution. Returns None when the id is
/// unknown or absent, in which case the request runs with no base URL.
pub fn load_environment(db: &Db, id: Option<&str>) -> Option<EnvironmentEntity> {
    let id = id?;
    if id.is_empty() {
        return None;
    }
    db.with_conn(|conn| read_one(conn, id)).ok().flatten()
}

pub async fn handle_get_environments(
    State(db): State<Db>,
) -> Result<Json<Vec<EnvironmentEntity>>, ApiError> {
    let envs = db.with_conn(|conn| read_all(conn)).map_err(db_error)?;
    Ok(Json(envs))
}

pub async fn handle_create_environment(
    State(db): State<Db>,
    Json(payload): Json<UpsertEnvironmentPayload>,
) -> Result<Json<EnvironmentEntity>, ApiError> {
    if payload.name.trim().is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "error": "Environment name is required." })),
        ));
    }

    let id = format!("env_{}", Uuid::new_v4().simple());
    let now = Utc::now().to_rfc3339();
    let vars_json = serde_json::to_string(&payload.variables).unwrap_or_else(|_| "[]".to_string());

    let entity = db
        .with_conn(|conn| {
            if payload.is_default {
                conn.execute("UPDATE environments SET is_default = 0", [])?;
            }
            conn.execute(
                "INSERT INTO environments (id, name, base_url, is_default, variables_json, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                rusqlite::params![
                    &id,
                    payload.name.trim(),
                    &payload.base_url,
                    payload.is_default as i64,
                    &vars_json,
                    &now
                ],
            )?;
            read_one(conn, &id)
        })
        .map_err(db_error)?;

    entity.map(Json).ok_or_else(|| db_error("environment vanished after insert"))
}

#[derive(Debug, Deserialize)]
pub struct ImportEnvironmentPayload {
    pub content: String,
}

/// Parse an environment definition WITHOUT persisting — cloud mode stores the
/// result in Supabase from the frontend.
pub async fn handle_parse_environment(
    Json(payload): Json<ImportEnvironmentPayload>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let parsed = PostmanEnvParser::parse(&payload.content)
        .map_err(|e| (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))))?;
    Ok(Json(json!({
        "name": parsed.name,
        "base_url": parsed.base_url,
        "variables": parsed.variables,
    })))
}

/// Import a Postman environment export (or Parallax's own export shape) and
/// create it as a regular environment.
pub async fn handle_import_environment(
    State(db): State<Db>,
    Json(payload): Json<ImportEnvironmentPayload>,
) -> Result<Json<EnvironmentEntity>, ApiError> {
    let parsed = PostmanEnvParser::parse(&payload.content)
        .map_err(|e| (StatusCode::BAD_REQUEST, Json(json!({ "error": e }))))?;

    handle_create_environment(
        State(db),
        Json(UpsertEnvironmentPayload {
            name: parsed.name,
            base_url: parsed.base_url,
            is_default: false,
            variables: parsed.variables,
        }),
    )
    .await
}

pub async fn handle_update_environment(
    State(db): State<Db>,
    Path(id): Path<String>,
    Json(payload): Json<UpsertEnvironmentPayload>,
) -> Result<Json<EnvironmentEntity>, ApiError> {
    let vars_json = serde_json::to_string(&payload.variables).unwrap_or_else(|_| "[]".to_string());

    let entity = db
        .with_conn(|conn| {
            if payload.is_default {
                conn.execute("UPDATE environments SET is_default = 0", [])?;
            }
            conn.execute(
                "UPDATE environments SET name = ?1, base_url = ?2, is_default = ?3, variables_json = ?4
                 WHERE id = ?5",
                rusqlite::params![
                    payload.name.trim(),
                    &payload.base_url,
                    payload.is_default as i64,
                    &vars_json,
                    &id
                ],
            )?;
            read_one(conn, &id)
        })
        .map_err(db_error)?;

    entity.map(Json).ok_or_else(|| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No environment with id {}", id) })),
        )
    })
}

pub async fn handle_delete_environment(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let deleted = db
        .with_conn(|conn| conn.execute("DELETE FROM environments WHERE id = ?1", [&id]))
        .map_err(db_error)?;

    if deleted == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No environment with id {}", id) })),
        ));
    }
    Ok(Json(json!({ "deleted": id })))
}
