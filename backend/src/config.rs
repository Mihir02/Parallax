pub struct Config {
    pub port: u16,
    pub db_path: String,
}

impl Config {
    pub fn from_env() -> Self {
        let port = std::env::var("PORT")
            .ok()
            .and_then(|p| p.parse().ok())
            .unwrap_or(8787);

        let db_path = std::env::var("DATABASE_URL")
            .unwrap_or_else(|_| "parallax.db".to_string());

        Self { port, db_path }
    }
}
