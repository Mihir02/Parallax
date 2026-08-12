# ---------- Frontend build ----------
FROM node:20-alpine AS frontend
WORKDIR /app
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---------- Backend build ----------
FROM rust:1-bookworm AS backend
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends pkg-config libssl-dev \
    && rm -rf /var/lib/apt/lists/*
COPY backend/ ./
RUN cargo build --release

# ---------- Runtime ----------
FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates libssl3 curl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=backend /app/target/release/parallax-backend /app/parallax-backend
COPY --from=frontend /app/dist /app/static

# One service: the Rust binary serves the API and the built frontend.
# Render injects PORT; DATABASE_URL defaults next to the binary (ephemeral —
# attach a persistent disk and point DATABASE_URL at it to keep data).
ENV HOST=0.0.0.0 \
    STATIC_DIR=/app/static \
    RUST_LOG=info

CMD ["/app/parallax-backend"]
