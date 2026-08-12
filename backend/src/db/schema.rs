use rusqlite::{Connection, Result};

pub fn init_db(conn: &Connection) -> Result<()> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS history (
            id TEXT PRIMARY KEY,
            created_at TEXT NOT NULL,
            comparison_type TEXT NOT NULL DEFAULT 'API Compare',
            source TEXT NOT NULL DEFAULT 'API Response',
            endpoint_name TEXT NOT NULL DEFAULT '',
            method TEXT NOT NULL DEFAULT '',
            path TEXT NOT NULL DEFAULT '',
            left_label TEXT NOT NULL DEFAULT 'Left Input',
            right_label TEXT NOT NULL DEFAULT 'Right Input',
            env_a_name TEXT NOT NULL DEFAULT '',
            env_b_name TEXT NOT NULL DEFAULT '',
            status_a INTEGER NOT NULL DEFAULT 0,
            status_b INTEGER NOT NULL DEFAULT 0,
            time_a_ms INTEGER NOT NULL DEFAULT 0,
            time_b_ms INTEGER NOT NULL DEFAULT 0,
            added_count INTEGER NOT NULL DEFAULT 0,
            removed_count INTEGER NOT NULL DEFAULT 0,
            modified_count INTEGER NOT NULL DEFAULT 0,
            structural_count INTEGER NOT NULL DEFAULT 0,
            left_json TEXT NOT NULL DEFAULT '',
            right_json TEXT NOT NULL DEFAULT '',
            array_strategy TEXT NOT NULL DEFAULT 'Auto',
            overrides_json TEXT NOT NULL DEFAULT '{}',
            left_request_json TEXT NOT NULL DEFAULT '',
            right_request_json TEXT NOT NULL DEFAULT '',
            request_json TEXT NOT NULL DEFAULT '',
            response_json TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS collections (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            json_content TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS environments (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            base_url TEXT NOT NULL,
            is_default INTEGER NOT NULL DEFAULT 0,
            variables_json TEXT NOT NULL DEFAULT '[]',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            session_data_json TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_history_created_at ON history (created_at DESC);
        ",
    )?;

    // Auto-migrate columns added after the first release. `ALTER TABLE ... ADD
    // COLUMN` fails harmlessly when the column already exists.
    let history_cols = [
        ("comparison_type", "TEXT NOT NULL DEFAULT 'API Compare'"),
        ("source", "TEXT NOT NULL DEFAULT 'API Response'"),
        ("left_label", "TEXT NOT NULL DEFAULT 'Left Input'"),
        ("right_label", "TEXT NOT NULL DEFAULT 'Right Input'"),
        ("left_json", "TEXT NOT NULL DEFAULT ''"),
        ("right_json", "TEXT NOT NULL DEFAULT ''"),
        ("array_strategy", "TEXT NOT NULL DEFAULT 'Auto'"),
        ("overrides_json", "TEXT NOT NULL DEFAULT '{}'"),
        ("left_request_json", "TEXT NOT NULL DEFAULT ''"),
        ("right_request_json", "TEXT NOT NULL DEFAULT ''"),
        ("request_json", "TEXT NOT NULL DEFAULT ''"),
        ("response_json", "TEXT NOT NULL DEFAULT ''"),
    ];
    for (name, def) in history_cols {
        let _ = conn.execute(&format!("ALTER TABLE history ADD COLUMN {} {}", name, def), []);
    }

    let env_cols = [("variables_json", "TEXT NOT NULL DEFAULT '[]'")];
    for (name, def) in env_cols {
        let _ = conn.execute(
            &format!("ALTER TABLE environments ADD COLUMN {} {}", name, def),
            [],
        );
    }

    Ok(())
}
