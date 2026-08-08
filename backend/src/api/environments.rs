use crate::db::Db;
use crate::models::environment::{CreateEnvironmentPayload, EnvironmentEntity};
use axum::{extract::State, Json};
use chrono::Utc;
use uuid::Uuid;

pub async fn handle_get_environments(State(db): State<Db>) -> Json<Vec<EnvironmentEntity>> {
    let envs = db
        .with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, name, base_url, is_default, created_at FROM environments ORDER BY created_at DESC",
            )?;
            let rows = stmt.query_map([], |row| {
                Ok(EnvironmentEntity {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    base_url: row.get(2)?,
                    is_default: row.get::<_, i64>(3)? != 0,
                    created_at: row.get(4)?,
                })
            })?;
            let mut list = Vec::new();
            for r in rows {
                if let Ok(e) = r {
                    list.push(e);
                }
            }
            Ok(list)
        })
        .unwrap_or_default();

    Json(envs)
}

pub async fn handle_create_environment(
    State(db): State<Db>,
    Json(payload): Json<CreateEnvironmentPayload>,
) -> Json<EnvironmentEntity> {
    let id = format!("env_{}", Uuid::new_v4().simple());
    let now = Utc::now().to_rfc3339();
    let entity = EnvironmentEntity {
        id: id.clone(),
        name: payload.name.clone(),
        base_url: payload.base_url.clone(),
        is_default: false,
        created_at: now.clone(),
    };

    let _ = db.with_conn(|conn| {
        conn.execute(
            "INSERT INTO environments (id, name, base_url, is_default, variables_json, created_at) VALUES (?1, ?2, ?3, 0, '{}', ?4)",
            (&id, &payload.name, &payload.base_url, &now),
        )
    });

    Json(entity)
}
