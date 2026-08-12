use parallax_backend::{api, config::Config, db::Db};
use std::net::{IpAddr, SocketAddr};
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::registry()
        .with(tracing_subscriber::EnvFilter::new(
            std::env::var("RUST_LOG").unwrap_or_else(|_| "info".to_string()),
        ))
        .with(tracing_subscriber::fmt::layer())
        .init();

    let cfg = Config::from_env();
    tracing::info!("SQLite database: {}", cfg.db_path);
    println!("SQLite database → {}", cfg.db_path);
    if let Some(dir) = &cfg.static_dir {
        tracing::info!("Serving frontend from: {}", dir);
        println!("Serving frontend from → {}", dir);
    }
    let db = Db::open(&cfg.db_path)?;

    let router = api::create_router(db, cfg.static_dir.as_deref());
    let ip: IpAddr = cfg
        .host
        .parse()
        .unwrap_or_else(|_| IpAddr::from([127, 0, 0, 1]));
    let addr = SocketAddr::from((ip, cfg.port));

    tracing::info!("Parallax Rust Backend running at http://{}", addr);
    println!("Parallax Rust Backend running → http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, router).await?;

    Ok(())
}
