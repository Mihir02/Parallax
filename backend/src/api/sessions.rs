use crate::db::Db;
use axum::{extract::State, Json};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct SessionItem {
    pub id: String,
    pub name: String,
    pub created_at: String,
    pub session_data_json: String,
}

pub async fn handle_get_sessions(State(db): State<Db>) -> Json<Vec<SessionItem>> {
    let sessions = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare("SELECT id, name, created_at, session_data_json FROM sessions ORDER BY created_at DESC")?;
            let rows = stmt.query_map([], |row| {
                Ok(SessionItem {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    created_at: row.get(2)?,
                    session_data_json: row.get(3)?,
                })
            })?;
            let mut list = Vec::new();
            for r in rows {
                if let Ok(item) = r {
                    list.push(item);
                }
            }
            Ok(list)
        })
        .unwrap_or_default();

    Json(sessions)
}
