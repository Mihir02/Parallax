use std::path::Path;

pub struct Config {
    pub port: u16,
    pub db_path: String,
    /// Bind address. Local dev stays loopback; hosting sets HOST=0.0.0.0.
    pub host: String,
    /// Directory of built frontend assets to serve; unset in local dev where
    /// Vite serves the frontend itself.
    pub static_dir: Option<String>,
}

/// Resolve a relative path against a stable root instead of the process CWD.
/// Launching `cargo run` from the repo root vs `backend/` used to silently
/// create two different databases; anchoring fixes that.
fn anchor_db_path(raw: &str) -> String {
    let p = Path::new(raw);
    if p.is_absolute() {
        return raw.to_string();
    }

    #[cfg(debug_assertions)]
    {
        // Dev builds: anchor to the crate directory (backend/), which is where
        // `cargo run` has historically created parallax.db.
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(p)
            .to_string_lossy()
            .into_owned()
    }

    #[cfg(not(debug_assertions))]
    {
        // Release builds: anchor next to the executable.
        std::env::current_exe()
            .ok()
            .and_then(|exe| exe.parent().map(|dir| dir.join(p)))
            .map(|full| full.to_string_lossy().into_owned())
            .unwrap_or_else(|| raw.to_string())
    }
}

impl Config {
    pub fn from_env() -> Self {
        let port = std::env::var("PORT")
            .ok()
            .and_then(|p| p.parse().ok())
            .unwrap_or(8787);

        let raw = std::env::var("DATABASE_URL").unwrap_or_else(|_| "parallax.db".to_string());
        let db_path = anchor_db_path(&raw);

        let host = std::env::var("HOST").unwrap_or_else(|_| "127.0.0.1".to_string());

        let static_dir = std::env::var("STATIC_DIR")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(|s| anchor_db_path(&s));

        Self {
            port,
            db_path,
            host,
            static_dir,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relative_paths_are_anchored() {
        let anchored = anchor_db_path("parallax.db");
        assert!(Path::new(&anchored).is_absolute(), "got: {}", anchored);
        assert!(anchored.ends_with("parallax.db"));
    }

    #[test]
    fn absolute_paths_pass_through() {
        let abs = if cfg!(windows) { r"C:\tmp\p.db" } else { "/tmp/p.db" };
        assert_eq!(anchor_db_path(abs), abs);
    }
}
