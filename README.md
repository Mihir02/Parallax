# Parallax

> High-Performance API Development & Semantic Response Comparison Platform

Parallax is an API development platform designed to analyze, diff, and compare API responses across different environments, staging servers, and application versions. Powered by a high-performance **Rust** semantic diff engine and a modern **React + Vite** frontend, Parallax highlights key changes, array element reordering, structural modifications, and value shifts without visual noise.

---

## ⚡ Feature Status Matrix

| Feature | Status | Description |
| :--- | :---: | :--- |
| **Quick JSON Compare** | 🟢 **Operational** | Real-time semantic JSON diff powered by Rust. Custom labels, line numbers, syntax highlighting, collapsible code blocks, array matching strategies, diff filters, and difference navigation. |
| **Comparison History** | 🟢 **Operational** | SQLite-backed history tracking (`JSON Compare` & `API Compare`). Displays divergence counts, custom labels, timestamps, and full click-to-restore capabilities. |
| **API Request Editor** | 🟡 *UI Prototype* | Interactive request builder (Params, Headers, Body, Auth). |
| **Multi-Window Compare**| 🟡 *UI Prototype* | Multi-pane side-by-side environment response comparison layout. |
| **Environment Manager** | 🟡 *UI Prototype* | Base URL and environment variable management (Production, Staging, Local). |
| **Workspace Dashboard** | 🟡 *UI Prototype* | Analytics, divergence stats, and workspace overview. |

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
│   │   ├── api/              # HTTP Route Handlers
│   │   │   ├── diff.rs       # POST /api/diff/compare (Semantic diff endpoint)
│   │   │   ├── history.rs    # GET & POST /api/history (SQLite persistence)
│   │   │   ├── proxy.rs      # API execution proxy handler
│   │   │   └── mod.rs        # Router setup & CORS configuration
│   │   ├── db/               # SQLite Database Management
│   │   │   ├── mod.rs        # Connection pool initialization
│   │   │   └── schema.rs     # Database tables & auto-migrations
│   │   ├── domain/           # Core Business & Algorithmic Logic
│   │   │   ├── diff_engine.rs# Rust Semantic Diff Engine (Array alignment & scoring)
│   │   │   └── proxy_engine.rs# Request proxying logic
│   │   ├── models/           # Serde Data Models & Types
│   │   └── main.rs           # Axum server entry point (port 8787)
│   └── Cargo.toml            # Rust dependencies & metadata
│
├── frontend/                 # React + Vite + TypeScript Frontend
│   ├── src/
│   │   ├── api/              # API Client & Backend Connectors (`client.ts`)
│   │   ├── components/
│   │   │   ├── common/       # JsonCodeEditor.tsx (Developer JSON Code Editor)
│   │   │   └── layout/       # App layout, Sidebar, Top Nav Header
│   │   ├── features/
│   │   │   ├── comparison/   # Shared DiffViewer, DiffFilterBar, IdentityKeyMenu, SemanticDiffTree
│   │   │   ├── history/      # HistoryView component & restoration
│   │   │   ├── dashboard/    # Workspace metrics & dashboard view
│   │   │   ├── multi-window/ # Multi-Window comparison grid
│   │   │   └── request-editor/# Interactive API request editor
│   │   ├── stores/           # Zustand state management stores
│   │   ├── views/            # Top-level screen views (ComparisonView, HistoryView, etc.)
│   │   ├── App.tsx           # Main application router & screen manager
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

### 1. Quick JSON Compare (Fully Functional)
- **Paste & Compare**: Enter any two JSON payloads to compute semantic differences instantly.
- **Custom Environment Labels**: Edit `Left Input` and `Right Input` labels inline (Press Enter to save, Escape to cancel). Custom names persist across diff viewer headers and history logs.
- **Developer JSON Editor**: Features synchronized line numbers, JSON syntax highlighting (keys, strings, numbers, booleans, nulls), collapsible object/array blocks, and inline syntax validation parse errors.
- **Array Matching Strategies**: Switch array alignment modes dynamically:
  - `Auto`: Automatic candidate key detection and structural similarity scoring.
  - `Position`: Index-by-index comparison.
  - `Structural`: Type & key match alignment ignoring item order.
  - `Key Override`: Match items based on specific property keys (e.g., `id`, `uuid`, `code`).
- **Diff Filters & Difference Navigation**: Toggle visibility for `+ Added`, `− Removed`, `≈ Modified`, and `◇ Structural` change categories, and step through differences using **Previous** and **Next** buttons.

### 2. History & Session Restoration (Fully Functional)
- Automatically saves comparisons to an embedded SQLite database (`parallax.db`).
- Lists historical runs with badges (`JSON Compare`, `User Input`), divergence counts, and relative timestamps.
- **One-Click Restore**: Click any history entry to reload raw JSON documents, custom labels, selected array strategy, and the computed diff tree.

---

## 📡 API Endpoints

The Rust backend exposes the following REST API endpoints at `http://127.0.0.1:8787`:

| Endpoint | Method | Description |
| :--- | :---: | :--- |
| `/healthz` | `GET` | Server health check endpoint |
| `/api/diff/compare` | `POST` | Computes semantic diff between two JSON structures |
| `/api/history` | `GET` | Fetches saved comparison history runs |
| `/api/history` | `POST` | Persists a comparison run to history |
| `/api/proxy` | `POST` | Proxies external HTTP requests to bypass CORS |

---

## 📄 License

MIT License. Built for API developers and platform engineers.
