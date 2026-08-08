# Parallax Agent Rules

- Preserve approved UI in /design.
- Production frontend = /frontend.
- Production backend = /backend Rust.
- /reference is behavioral reference only.
- server.py is NOT production.
- One shared Rust semantic diff engine for Quick JSON and API comparison.
- Reuse RequestEditor for multi-window comparison.
- No mock data in production workflows.
- Verify actual browser workflows, not just compilation.
- Inspect current code before rewriting.
- Prefer incremental vertical slices.