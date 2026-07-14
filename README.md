# Jungle Clash 🐯

A multiplayer **Jungle Chess** (鬥獸棋 / Dou Shou Qi) web app — play locally,
against an AI, or online in a shared room — with a 2D board, an optional 3D
(Three.js) view, and full 4-language UI.

**Languages:** [English](./README.en.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md) · [日本語](./README.ja.md)

> **Why this repo also teaches Python.** It grew out of the D8 *Conway's Game of
> Life* assignment, whose whole point is four numpy ideas. Those ideas are kept
> alive here in two places: the original
> [`D8_conway_game_of_life/`](./D8_conway_game_of_life/) core, and a numpy
> re-implementation of the Jungle rules in
> [`jungle-python/`](./jungle-python/).

## Features

- **Three ways to play:** local 2-player, vs AI (easy / normal), and online rooms.
- **2D and 3D views** of the same board (toggle any time).
- **i18n:** English, Traditional Chinese, Simplified Chinese, Japanese.
- **Zero-build shared preview:** a self-contained `web/public/play.html`.
- **Tested Python core:** rules + rooms unit tests, plus a numpy learning core.

## Tech stack

| Layer | Technology |
|---|---|
| Web client | React 18 + TypeScript + Vite |
| 3D view | Three.js |
| Rules (shared) | TypeScript (`packages/shared`) |
| Backend | Python + FastAPI + WebSockets (`server-py`) |
| Python learning core | numpy + matplotlib (`jungle-python/`, `D8_conway_game_of_life/`) |
| Dev env | GitHub Codespaces devcontainer |

## Architecture

```
                +-------------------- browser --------------------+
                |  React app (web/)          play.html (no build) |
                |   Board / Board3D / Hud     vanilla JS engine    |
                +------------------+------------------------------+
                                   | WebSocket (JSON protocol)
                                   v
                        +---------------------+
                        |  FastAPI  server-py |  rooms & sessions
                        |  engine.py (rules)  |  <-- mirror of -->
                        +---------------------+       jungle.ts
                                   ^
     packages/shared/src/jungle.ts | (same rules, TypeScript)
     used by the React client and the AI (jungle-bot.ts)

     jungle-python/  numpy + matplotlib re-implementation (learning core)
     D8_conway.../   original Conway's Game of Life numpy core
```

## Repository layout

```
cell-wars/
├─ web/                     # React + TypeScript + Vite client
│  ├─ src/components/       # Board, Board3D, Hud, Menu, GameScreen
│  ├─ src/i18n/             # 4-language dictionaries + provider
│  ├─ src/net/useRoom.ts    # online-room WebSocket hook
│  ├─ src/game/useLocalGame.ts
│  └─ public/play.html      # standalone, no-build version
├─ packages/shared/src/     # jungle.ts (rules), jungle-bot.ts (AI), protocol.ts
├─ server-py/               # FastAPI: engine.py, game.py, main.py, tests
├─ jungle-python/           # numpy + matplotlib learning core (Jungle rules)
├─ D8_conway_game_of_life/  # original Conway's Game of Life numpy core
├─ dev.sh / preview.sh / share.sh
└─ .devcontainer/
```

## Game rules (summary)

Board is 7 columns × 9 rows. Each side has 8 animals. Full, precise rules
(including exactly how you win or lose) are in the language READMEs above.

**Ranks (high beats low):** 🐘 elephant 8 > 🦁 lion 7 > 🐯 tiger 6 > 🐆 leopard 5 >
🐺 wolf 4 > 🐕 dog 3 > 🐱 cat 2 > 🐭 rat 1.

- **Move:** one square orthogonally (not diagonally).
- **Capture:** land on an enemy of **equal or lower** rank.
- **Rat & elephant:** the rat (1) may capture the elephant (8); the elephant may
  **not** capture the rat.
- **Water:** only the rat may enter the river. Lion and tiger **jump** across a
  river (straight line) unless a rat sits in the water on the path.
- **A rat in the water cannot capture, and cannot be captured by, a piece on land**
  (and vice-versa).
- **Trap:** an enemy piece standing on your trap drops to rank 0, so any of your
  pieces can capture it there.
- **Den:** you may never enter your **own** den.

### How to win / lose (three ways)

1. **Enter the enemy den** — move any piece into the opponent's den. You win
   immediately.
2. **Capture every enemy piece** — if the opponent has no pieces left, you win.
3. **Stalemate = loss for the stuck side** — if the player to move has no legal
   move, the *other* player wins.

## Python learning core (`jungle-python/`)

The game's rules are re-expressed with numpy so it teaches the same four ideas
as the D8 Conway assignment:

| Core idea | Game of Life | Jungle (numpy) |
|---|---|---|
| 2D `np.ndarray` grid | `random_grid()` | `owner` / `rank` int8 planes |
| Vectorised `np.roll` | `count_neighbors()` | `shift()` + `step_move_targets()` |
| Boolean-mask rules | born / survive masks | capture & trap masks |
| matplotlib viz | snapshot / GIF / chart | snapshot / self-play GIF / heatmap |

```bash
cd jungle-python
pip install -r requirements.txt
python3 test_equivalence.py   # numpy engine == server-py/engine.py, vec == loop
python3 visualize.py          # board snapshot, self-play GIF, charts
```

See [`jungle-python/README.md`](./jungle-python/README.md) for how the vectorised
move generation works.

## Running the app

### Option A — full dev (React + FastAPI)

```bash
./dev.sh          # web on :5173, api on :8787
```

### Option B — production preview

```bash
./preview.sh      # build + vite preview on :4173, api on :8787
```

### Option C — zero-build shared preview (Python only)

```bash
./share.sh        # http://localhost:8787/play.html  (+ /ws online play)
```

### Manual

```bash
# backend
cd server-py && python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8787
# frontend (another terminal)
cd web && npm install && npm run dev -- --host
```

### GitHub Codespaces (share with a friend)

1. Open the repo in a Codespace and run `./dev.sh` (or `./share.sh`).
2. Open the **Ports** panel, find port **5173** (or **8787** for `share.sh`).
3. Right-click the port row → **Port Visibility** → **Public**.
4. Copy the forwarded `https://…-5173.app.github.dev/` URL and share it.

### Deploy to Cloudflare (Pages + Workers)

Host the static frontend on **Cloudflare Pages** and the online room server on
**Cloudflare Workers + Durable Objects** (`worker/`), which reuses the shared
TypeScript rules. One Durable Object per room holds the authoritative state.
See **[DEPLOY.cloudflare.md](./DEPLOY.cloudflare.md)** for full steps.

```bash
cd worker && npm run deploy                     # WebSocket Worker
VITE_WS_URL="wss://<worker>/ws" npm run build    # Pages frontend -> web/dist
```

## Tests

```bash
cd server-py
python3 test_engine.py   # 13 rules tests
python3 test_game.py     #  6 room/session tests
cd ../jungle-python
python3 test_equivalence.py
```
