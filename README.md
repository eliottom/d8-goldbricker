# Jungle Clash 🐯

A multiplayer **Jungle Chess** (鬥獸棋 / Dou Shou Qi) web app — play locally,
against an AI, or online in a shared room — with a 2D board, an optional 3D
(Three.js) view, and full 4-language UI.

**Languages:** **English** · [繁體中文](./docs/README.zh-TW.md) · [简体中文](./docs/README.zh-CN.md) · [日本語](./docs/README.ja.md)

## Features

- **Three ways to play:** local 2-player, vs AI (easy / normal), and online rooms.
- **2D and 3D views** of the same board (toggle any time).
- **i18n:** English, Traditional Chinese, Simplified Chinese, Japanese.
- **Tested Python core:** rules + rooms unit tests, plus a numpy learning core.
- **Membership & admin:** Email/password + Google hybrid login, Free/VIP plans,
  member dashboard, and an admin dashboard (self-contained, uninstallable module
  — see [docs/membership/](./docs/membership/README.md)).
- **Modern UI:** Tailwind v4 + shadcn-style components + React Bits animations.
- **Editable Project Info:** The landing page presents a responsive tools-and-stack
  grid with SVG category icons, descriptions, and percentage values. Admins manage
  its entries in **Admin → Page Builder → Project Info**.
- **One-command deploy:** Docker Compose stack (FastAPI + Nginx).

## Tech stack

| Layer | Technology |
|---|---|
| Web client | React 18 + TypeScript + Vite |
| UI | Tailwind v4 + shadcn-style components + React Bits |
| 3D view | Three.js |
| Rules (shared) | TypeScript (`packages/shared`) |
| Backend | Python + FastAPI + WebSockets + SQLite (`server`) |
| Auth/membership | Email + Google hybrid, Free/VIP (uninstallable `mm_*` module) |
| Python learning core | numpy + matplotlib (`server/jungle-python/`, `D8_conway_game_of_life/`) |
| Deploy | Docker Compose (server + Nginx frontend) |
| Dev env | GitHub Codespaces devcontainer |

## Repository layout

```
d8-goldbricker/
├─ frontend/                     # React + TypeScript + Vite client
│  ├─ src/components/       # Board, Board3D, Hud, Menu, GameScreen
│  ├─ src/i18n/             # 4-language dictionaries + provider
│  ├─ src/net/useRoom.ts    # online-room WebSocket hook
│  ├─ src/game/useLocalGame.ts
├─ packages/shared/src/     # jungle.ts (rules), jungle-bot.ts (AI), protocol.ts
├─ server/               # FastAPI: engine.py, game.py, main.py, tests
├─ server/jungle-python/           # numpy + matplotlib learning core (Jungle rules)
├─ D8_conway_game_of_life/  # original Conway's Game of Life numpy source
├─ docs/                    # translations, deployment, alignment, membership, component docs
├─ README.md    # only documentation retained at repository root
└─ dev.sh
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

## Python learning core

The game's rules are re-expressed with numpy so it teaches the same four ideas
as the D8 Conway assignment:

| Core idea | Game of Life | Jungle (numpy) |
|---|---|---|
| 2D `np.ndarray` grid | `random_grid()` | `owner` / `rank` int8 planes |
| Vectorised `np.roll` | `count_neighbors()` | `shift()` + `step_move_targets()` |
| Boolean-mask rules | born / survive masks | capture & trap masks |
| matplotlib viz | snapshot / GIF / chart | snapshot / self-play GIF / heatmap |

```bash
cd server/jungle-python
pip install -r requirements.txt
python3 test_equivalence.py   # numpy engine == server/engine.py, vec == loop
python3 visualize.py          # board snapshot, self-play GIF, charts
```
