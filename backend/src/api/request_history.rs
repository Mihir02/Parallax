use crate::db::Db;
use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::json;
use uuid::Uuid;

type ApiError = (StatusCode, Json<serde_json::Value>);

fn db_error(e: impl std::fmt::Display) -> ApiError {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "error": e.to_string() })),
    )
}

/// Stored response bodies are capped so a single large download cannot bloat
/// the database; the flag lets the UI say the replay is partial.
pub const BODY_CAP_BYTES: usize = 512 * 1024;

/// Truncate at a char boundary at or below `cap` bytes.
pub fn cap_body(body: &str) -> (String, bool) {
    if body.len() <= BODY_CAP_BYTES {
        return (body.to_string(), false);
    }
    let mut end = BODY_CAP_BYTES;
    while end > 0 && !body.is_char_boundary(end) {
        end -= 1;
    }
    (body[..end].to_string(), true)
}

/// List-shaped view: everything History needs to render a row, never the body.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RequestHistorySummary {
    pub id: String,
    pub created_at: String,
    pub method: String,
    pub url: String,
    pub status: u16,
    pub status_text: String,
    pub time_ms: u64,
    pub size_bytes: u64,
    pub env_name: String,
    pub source: String,
    pub error: Option<String>,
    pub response_truncated: bool,
}

/// Full entry: enough to restore the request editor and replay the response.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RequestHistoryItem {
    #[serde(flatten)]
    pub summary: RequestHistorySummary,
    pub env_id: String,
    pub content_type: String,
    pub request_json: String,
    pub response_body: String,
    pub response_headers_json: String,
}

/// Insert-side view; `id` and `created_at` are assigned by `insert`.
#[derive(Debug, Clone, Default)]
pub struct RequestHistoryRecord {
    pub method: String,
    pub url: String,
    pub status: u16,
    pub status_text: String,
    pub time_ms: u64,
    pub size_bytes: u64,
    pub content_type: String,
    pub env_id: String,
    pub env_name: String,
    pub source: String,
    pub error: Option<String>,
    pub request_json: String,
    pub response_body: String,
    pub response_headers_json: String,
}

pub fn insert(db: &Db, r: RequestHistoryRecord) -> rusqlite::Result<String> {
    let id = format!("req_{}", Uuid::new_v4().simple());
    let created_at = Utc::now().to_rfc3339();
    let (body, truncated) = cap_body(&r.response_body);

    db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO request_history (
                id, created_at, method, url, status, status_text, time_ms, size_bytes,
                content_type, env_id, env_name, source, error, request_json,
                response_body, response_truncated, response_headers_json
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)",
            rusqlite::params![
                &id,
                &created_at,
                &r.method,
                &r.url,
                r.status as i64,
                &r.status_text,
                r.time_ms as i64,
                r.size_bytes as i64,
                &r.content_type,
                &r.env_id,
                &r.env_name,
                &r.source,
                &r.error,
                &r.request_json,
                &body,
                truncated as i64,
                &r.response_headers_json,
            ],
        )
    })?;
    Ok(id)
}

/// Logging a request must never fail the request itself.
pub fn insert_logged(db: &Db, record: RequestHistoryRecord) -> Option<String> {
    match insert(db, record) {
        Ok(id) => Some(id),
        Err(e) => {
            tracing::error!("failed to persist request history entry: {}", e);
            None
        }
    }
}

const SUMMARY_COLUMNS: &str = "id, created_at, method, url, status, status_text, time_ms,
    size_bytes, env_name, source, error, response_truncated";

fn map_summary(row: &rusqlite::Row) -> rusqlite::Result<RequestHistorySummary> {
    Ok(RequestHistorySummary {
        id: row.get(0)?,
        created_at: row.get(1)?,
        method: row.get(2)?,
        url: row.get(3)?,
        status: row.get::<_, i64>(4)? as u16,
        status_text: row.get(5)?,
        time_ms: row.get::<_, i64>(6)? as u64,
        size_bytes: row.get::<_, i64>(7)? as u64,
        env_name: row.get(8)?,
        source: row.get(9)?,
        error: row.get(10)?,
        response_truncated: row.get::<_, i64>(11)? != 0,
    })
}

#[derive(Debug, Deserialize)]
pub struct ListParams {
    pub limit: Option<usize>,
}

pub async fn handle_list(
    State(db): State<Db>,
    Query(params): Query<ListParams>,
) -> Result<Json<Vec<RequestHistorySummary>>, ApiError> {
    let limit = params.limit.unwrap_or(200).min(1000);
    let items = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare(&format!(
                "SELECT {} FROM request_history ORDER BY created_at DESC LIMIT ?1",
                SUMMARY_COLUMNS
            ))?;
            let rows = stmt.query_map([limit as i64], map_summary)?;
            rows.collect::<rusqlite::Result<Vec<_>>>()
        })
        .map_err(db_error)?;
    Ok(Json(items))
}

pub async fn handle_get(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<RequestHistoryItem>, ApiError> {
    let item = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare(&format!(
                "SELECT {}, env_id, content_type, request_json, response_body, response_headers_json
                 FROM request_history WHERE id = ?1",
                SUMMARY_COLUMNS
            ))?;
            let mut rows = stmt.query_map([&id], |row| {
                Ok(RequestHistoryItem {
                    summary: map_summary(row)?,
                    env_id: row.get(12)?,
                    content_type: row.get(13)?,
                    request_json: row.get(14)?,
                    response_body: row.get(15)?,
                    response_headers_json: row.get(16)?,
                })
            })?;
            rows.next().transpose()
        })
        .map_err(db_error)?;

    item.map(Json).ok_or_else(|| {
        (
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No request history entry with id {}", id) })),
        )
    })
}

pub async fn handle_delete(
    State(db): State<Db>,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let deleted = db
        .with_conn(|conn| conn.execute("DELETE FROM request_history WHERE id = ?1", [&id]))
        .map_err(db_error)?;

    if deleted == 0 {
        return Err((
            StatusCode::NOT_FOUND,
            Json(json!({ "error": format!("No request history entry with id {}", id) })),
        ));
    }
    Ok(Json(json!({ "deleted": id })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cap_body_respects_char_boundaries() {
        let (s, truncated) = cap_body("short");
        assert_eq!(s, "short");
        assert!(!truncated);

        // Multibyte char straddling the cap must not split.
        let big = "é".repeat(BODY_CAP_BYTES); // 2 bytes each → over cap
        let (capped, truncated) = cap_body(&big);
        assert!(truncated);
        assert!(capped.len() <= BODY_CAP_BYTES);
        assert!(capped.chars().all(|c| c == 'é'));
    }

    #[test]
    fn request_history_round_trips() {
        let db = Db::open_in_memory().expect("db");
        let id = insert(
            &db,
            RequestHistoryRecord {
                method: "GET".into(),
                url: "https://api.test/things?limit=5".into(),
                status: 200,
                status_text: "OK".into(),
                time_ms: 42,
                size_bytes: 7,
                content_type: "application/json".into(),
                env_name: "Staging".into(),
                source: "editor".into(),
                request_json: "{\"method\":\"GET\"}".into(),
                response_body: "{\"a\":1}".into(),
                response_headers_json: "[]".into(),
                ..Default::default()
            },
        )
        .expect("insert");

        let (stored_url, stored_body, truncated) = db
            .with_conn(|conn| {
                conn.query_row(
                    "SELECT url, response_body, response_truncated FROM request_history WHERE id = ?1",
                    [&id],
                    |row| {
                        Ok((
                            row.get::<_, String>(0)?,
                            row.get::<_, String>(1)?,
                            row.get::<_, i64>(2)?,
                        ))
                    },
                )
            })
            .expect("query");

        assert_eq!(stored_url, "https://api.test/things?limit=5");
        assert_eq!(stored_body, "{\"a\":1}");
        assert_eq!(truncated, 0);
    }
}
