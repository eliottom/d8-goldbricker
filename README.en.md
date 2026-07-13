# 🧬 Cell Wars

> A competitive multiplayer twist on **Conway's Game of Life** (project D8): turn "simple local rules → complex global emergence" into a head-to-head battle.

**Language:** **English** · [日本語](README.ja.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md)

---

## 🏗️ System Architecture

There are two ways to run the game:

- **Standalone (`play.html`)** — a single, self-contained HTML file with a pure client-side JS engine. No build, no server. Supports Local 2P and vs Bot.
- **Online version** — an *authoritative* Python server plus a React web client.

Online data flow:

```
 Player A ┐                                   ┌ evolve grid (numpy)
          ├─ WebSocket /ws ──▶ FastAPI ──────▶┤ GameHub / Session
 Player B ┘   (Vite proxy)     (main.py)      └ score → broadcast
          ◀──────── grid + scores (authoritative) ───────
```

The **server is the single source of truth**: after both players press Ready, only the server evolves the board and broadcasts the resulting grid and scores, so the two clients can never desync.

| Layer | Path | Responsibility |
| --- | --- | --- |
| Engine | `server-py/engine.py` | numpy Immigration-Game engine: `create_grid`, `step`, `score`, `PATTERNS`, `stamp` |
| Game state | `server-py/game.py` | Framework-free `GameHub` + `Session`: rooms, matchmaking, round state machine (unit-tested) |
| Transport | `server-py/main.py` | Thin FastAPI WebSocket adapter |
| Shared types | `packages/shared` | Grid decode + WebSocket protocol types (TypeScript) |
| Web client | `web/` | React 19 + Vite + Tailwind: `Board` (Canvas), `Hud`, `Menu`, `net/useRoom.ts`, `i18n/` |

WebSocket protocol:

- **Client → Server:** `join`, `place`, `clear`, `ready`, `rematch`
- **Server → Client:** `joined`, `peer`, `phase`, `grid`, `ready`, `result`, `error`

---

## 🧠 Tech Stack

- **Backend:** Python 3.10+ · FastAPI + WebSocket (`uvicorn --reload`) · **numpy** engine
- **Frontend:** React 19 + TypeScript · **Vite 6** · **Tailwind v4** + shadcn-style tokens · Canvas rendering
- **3D view:** optional **Three.js** 3D board with a **2D / 3D** toggle (drag to orbit, scroll to zoom, click to place) — `play.html` lazy-loads Three.js from a CDN, the React app uses the `three` package
- **Shared:** TypeScript package for grid/protocol types (`packages/shared`)
- **i18n:** built-in UI localization (English / 繁體中文 / 日本語), remembered in `localStorage` — in both the React app and `play.html`
- **Tooling:** npm workspaces · helper scripts `dev.sh` / `run.sh` / `preview.sh` / `share.sh` · GitHub **Codespaces** dev container (`.devcontainer/`)

---

## 🎮 Game Rules

The board is a **2D toroidal grid** (edges wrap around). Every cell is one of: **dead (0)**, **Player 1 (blue)**, or **Player 2 (red)**. Rules follow the **Immigration Game** (a two-color Conway variant), evaluated over the **8 (Moore) neighbors** and updated **simultaneously** each generation:

| Situation | Result |
| --- | --- |
| A live cell with **2 or 3** live neighbors | Survives (keeps its color) |
| A dead cell with **exactly 3** live neighbors | Becomes alive; color = **majority** color of those 3 neighbors (tie → P1) |
| Any other case | Dies / stays dead |

That is the emergent core of D8: you only ever place cells — expansion, decay, and conquest all *emerge* from these local rules.

---

## 🕹️ How to Play

Each **round** has three phases:

1. **Placement** — spend a **budget** to stamp your own cells and patterns onto the board: single **cell**, **blinker**, **glider**, **block**.
2. **Evolution** — the engine advances **N generations**.
3. **Scoring** — count each side's live cells and add them to the running total.

Modes:

- 🤝 **Local 2P** — two players share one machine, placing in turn.
- 🤖 **vs Bot** — play against an AI that auto-places.
- 🌐 **Online** — two players enter the **same room code**; each places, then presses **Ready**; the server evolves and broadcasts to both.

Switch the board between **2D and 3D** at any time with the toggle above it — in 3D: **drag** to orbit, **scroll** to zoom, **click** a cell to place.

Default settings: **32×32** board · budget **18** · **24** generations per round · **3** rounds · wrap **on**.

---

## 🏆 Win / Lose Conditions

**Per round** — when the cells stop evolving (after the set number of generations), the board freezes and we simply **count how many live cells each color has**:

- **Your round score = the number of your surviving cells.** Blue counts blue cells, Red counts red cells.
- Whoever has **more cells wins that round**. Equal counts = a **round tie**.

**Per match** — each round's cell count is **added to a running total**. After the final round, the **higher running total wins the match**.

Worked example (best of 3 rounds):

| Round | Blue cells alive | Red cells alive | Round winner |
| --- | --- | --- | --- |
| 1 | 40 | 28 | 🔵 Blue |
| 2 | 15 | 33 | 🔴 Red |
| 3 | 22 | 20 | 🔵 Blue |
| **Total** | **77** | **81** | 🔴 **Red** |

**Result: Red wins the match (81 > 77).** Note the match is decided by the **total number of cells across all rounds**, not by how many rounds you won — here Blue won 2 of the 3 rounds but still lost the match. If the totals are equal, the match is a **draw**.

Strategy: build gliders to invade, blinkers to hold territory, and exploit the majority-color birth rule to *convert* your opponent's cells into your own.

---

## 🚀 Quick Start

```bash
# Instant, no install — just open the single file in a browser:
open play.html            # Local 2P + vs Bot

# Full online version (Python backend + Vite web):
bash dev.sh               # backend :8787 + web :5173
# then open two tabs at http://localhost:5173 and enter the same room code
```

Develop in the cloud with **GitHub Codespaces**: push the repo, then **Code ▸ Codespaces ▸ Create codespace**; the dev container auto-installs everything and forwards port **5173**. Run `bash dev.sh` inside the Codespace.

---

## 📜 License

MIT — free to use for learning.
