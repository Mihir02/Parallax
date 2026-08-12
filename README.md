# Parallax

> High-Performance API Development & Semantic Response Comparison Platform

Parallax is an API development platform designed to analyze, diff, and compare API responses across different environments, staging servers, and application versions. Powered by a high-performance **Rust** semantic diff engine and a modern **React + Vite** frontend, Parallax highlights key changes, array element reordering, structural modifications, and value shifts without visual noise.

---

## ⚡ Feature Status Matrix

| Feature | Status | Description |
| :--- | :---: | :--- |
| **API Request Editor** | 🟢 **Operational** | Multi-tab editor with real HTTP execution through Rust: method, URL, environment, params, headers, auth (Bearer / Basic / API key), raw body, plus status, latency, size and response headers. Requests can be saved into collections (Save / Save As / delete) with dirty-state tabs. |
| **Quick JSON Compare** | 🟢 **Operational** | Semantic JSON diff powered by Rust. Renamable inputs, line numbers, syntax highlighting, collapsible blocks, parse errors with line/column, array-matching strategies, diff filters and difference navigation. |
| **Multi-Window Compare**| 🟢 **Operational** | 2–4 request windows side by side with a COMPARE rail between every adjacent pair. Each compared pair gets its own collapsible panel: summary cards (status / time / size / URL) over the shared semantic diff, with independent filters and array strategies per pair. |
| **History** | 🟢 **Operational** | Two SQLite-backed logs: **Comparisons** (Quick JSON + API pairs, click-to-restore) and **Requests** (every executed send with status/latency/size/env; click opens an Editor tab replaying the recorded response — nothing re-fires). |
| **Environment Manager** | 🟢 **Operational** | Full CRUD plus **Postman environment import** (file or pasted JSON; `type: "secret"` variables are flagged and masked). `{{variable}}` interpolation applied by Rust across URL, params, headers, auth and body. |
| **Collections** | 🟢 **Operational** | Postman v2.x import, create-from-UI, and per-request save/update/delete — all persisted to SQLite; the sidebar tree focuses the request's editor tab. |
| **Workspace Dashboard** | 🟢 **Operational** | Requests sent, success rate, avg/p95 latency, top endpoints, divergence rate, change breakdown, and a merged recent-activity feed — all computed from persisted runs. |
| **Layout** | 🟢 **Operational** | No top bar — all navigation lives in a resizable, collapsible left sidebar. Editors, response panes and comparison areas are drag-resizable, and every input survives switching screens. |

> Every number and list in the UI comes from the Rust backend or SQLite. There is no mock or demo data in any workflow.

---

## 🚀 Getting Started

### Prerequisites
- **Rust** (`cargo` 1.75+)
- **Node.js** (v18+) and `npm`

---

### Running the Application

Parallax consists of a Rust backend server and a React frontend dev server.

#### 1. Start the Rust Backend Server
The backend handles semantic diffing, proxying, and SQLite history persistence.

```bash
cd backend
cargo run
```
*The backend runs at `http://127.0.0.1:8787`.*

#### 2. Start the Frontend Development Server
The frontend provides the interactive user interface.

```bash
cd frontend
npm install
npm run dev
```
*The web interface runs at `http://localhost:3000`.*

---

## 📂 Project Folder Structure

```
Parallax/
├── backend/                  # Rust Axum Web Backend & Diff Engine
│   ├── src/
│   │   ├── api/              # HTTP route handlers
│   │   │   ├── requests.rs   # Request execution & API comparison
│   │   │   ├── diff.rs       # The shared semantic diff endpoint
│   │   │   ├── collections.rs# Postman import & persistence
│   │   │   ├── environments.rs# Environment CRUD
│   │   │   ├── history.rs    # Run persistence & restore
│   │   │   └── mod.rs        # Router setup & CORS configuration
│   │   ├── db/               # SQLite management
│   │   │   ├── mod.rs        # Connection handling
│   │   │   └── schema.rs     # Tables & auto-migrations
│   │   ├── domain/           # Core business & algorithmic logic
│   │   │   ├── diff_engine.rs  # Semantic diff (array alignment & scoring)
│   │   │   ├── request_engine.rs# HTTP execution, auth, variable resolution
│   │   │   ├── postman_parser.rs# Postman v2.x collection parsing
│   │   │   └── var_resolver.rs  # {{variable}} interpolation
│   │   ├── models/           # Serde data models & types
│   │   └── main.rs           # Axum server entry point (port 8787)
│   └── Cargo.toml            # Rust dependencies & metadata
│
├── frontend/                 # React + Vite + TypeScript Frontend
│   ├── src/
│   │   ├── api/              # API client (`client.ts`)
│   │   ├── components/common/# JsonCodeEditor (line numbers, highlighting, folding)
│   │   ├── features/
│   │   │   ├── comparison/   # Shared DiffViewer, DiffFilterBar, IdentityKeyMenu, SemanticDiffTree
│   │   │   ├── collections/  # Collection tree & Postman import dialog
│   │   │   └── request-editor/# RequestEditor reused by the editor and both compare panes
│   │   ├── stores/           # Zustand state management stores
│   │   ├── views/            # Top-level screens
│   │   ├── App.tsx           # Shell, navigation, history restore routing
│   │   └── main.tsx          # React application entry point
│   ├── package.json          # Frontend dependencies
│   ├── tailwind.config.js    # Custom Stitch design tokens & styling
│   └── vite.config.ts        # Vite configuration & dev server (port 3000)
│
├── design/                   # UI/UX Specifications & Stitch Design System
│   └── DESIGN.md             # Color tokens, typography, and spacing rules
│
└── reference/                # Architecture references & legacy prototype code
```

---

## 🛠 Features Breakdown

### 1. Normal API Request
Rust owns execution. The editor sends a `RequestSpec` and the backend resolves the
environment base URL, `{{variable}}` placeholders, enabled query params, headers,
auth and body before issuing the call — then reports status, latency, size and
response headers. Hop-by-hop headers are stripped, mirroring the reference proxy.

### 2. Quick JSON Compare
- **Two free-form inputs**, each renamable inline (Enter saves, Escape cancels).
  Names such as `Production v2` / `Legacy` / `Before` flow into the diff headers
  and into History. No presets, no seeded payloads.
- **Developer JSON editor**: line numbers, semantic syntax highlighting,
  collapsible objects and arrays, and parse errors reported with line and column.
  Highlighting is dropped past 4,000 lines so very large documents stay responsive.
- **Array matching strategies**, switchable repeatedly without the menu losing
  options; the active strategy stays listed and bold:
  - `Auto` — candidate identity-key detection with confidence scoring
  - `Position` — index-by-index
  - `Structural similarity` — order-insensitive shape matching
  - `Property key` — align on a specific field (`id`, `sku`, …)
- **Filters and navigation**: `Added` / `Removed` / `Modified` / `Structural`
  each with a semantic icon, plus Previous/Next stepping that scrolls the focused
  difference into view and expands any collapsed ancestors.

### 3. Multi-Window API Comparison
The same `RequestEditor` component twice — not a second API client. Each side has
its own method, URL, environment, params, headers, auth, body, Send button and
response pane. **Compare** executes both concurrently through Rust and passes the
two responses through the *same* diff engine Quick JSON Compare uses. If a side
fails or returns non-JSON, the panel says which side and why.

### 4. History
Both comparison types are persisted to SQLite (`parallax.db`).
- Quick JSON Compare stores `source = User Input` with both documents, labels and
  the array-strategy overrides.
- API comparison stores `source = API Response` with both request definitions,
  environments, labels, responses and timings.

Restoring a Quick JSON run reloads the documents, labels and overrides and
re-diffs them. Restoring an API run reloads both request editors and replays the
**recorded** responses — it does not silently re-issue live calls; press Compare
to execute again. Re-diffing after a strategy change never creates a duplicate
history entry.

### 5. Collections & Environments
Postman v2.x collections are parsed by Rust and stored, so the sidebar tree
survives a reload; selecting a request loads its method, path, params, headers and
body into the editor. Environments support full CRUD over base URLs and variables,
with secret masking, and are resolved server-side at execution time.

---

## 📡 API Endpoints

The Rust backend exposes the following REST API endpoints at `http://127.0.0.1:8787`:

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/healthz` | `GET` | Server health check |
| `/api/request/execute` | `POST` | Executes one request (resolves environment, variables, params, auth, body) and logs it to the request history |
| `/api/compare/requests` | `POST` | Executes two requests concurrently, diffs them, and records the run |
| `/api/diff/compare` | `POST` | The shared semantic diff engine; optionally persists the run |
| `/api/collections` | `GET` / `POST` | Lists / creates collections |
| `/api/collections/import` | `POST` | Parses and stores a Postman v2.x collection |
| `/api/collections/:id` | `PUT` / `DELETE` | Replaces / removes a collection |
| `/api/environments` | `GET` / `POST` | Lists / creates environments |
| `/api/environments/import` | `POST` | Imports a Postman environment export (or Parallax's own shape) |
| `/api/environments/:id` | `PUT` / `DELETE` | Updates / deletes an environment |
| `/api/history` | `GET` / `POST` | Lists / records comparison runs |
| `/api/history/:id` | `GET` / `DELETE` | Fetches a run for restore / deletes it |
| `/api/request-history` | `GET` | Lists executed requests (summaries; bodies stay server-side) |
| `/api/request-history/:id` | `GET` / `DELETE` | Fetches a recorded request+response for replay / deletes it |

---

## ☁️ Deploying to Render

The repo ships a multi-stage `Dockerfile` (Node builds the frontend, Rust builds the
backend, and the release binary serves both) plus a `render.yaml` blueprint.

- One **Docker web service**; health check on `/healthz`; Render's `PORT` is honored
  and `HOST=0.0.0.0`/`STATIC_DIR=/app/static` are set in the image.
- **Free-plan caveat:** there is no persistent disk, so the SQLite database
  (history, collections, environments) resets on every deploy or restart. On a paid
  instance, attach a disk (e.g. `/var/data`) and set `DATABASE_URL=/var/data/parallax.db`.

Local production mode works the same way:

```bash
STATIC_DIR=../frontend/dist HOST=0.0.0.0 cargo run --release
```

---

## 📄 License

MIT License. Built for API developers and platform engineers.
