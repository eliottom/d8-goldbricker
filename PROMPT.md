# Build prompt — “Jungle Clash” multiplayer web game

> This is the full AI prompt used to generate the project, kept for reference.

## Goal

Build a fun, polished **multiplayer Jungle Chess (鬥獸棋 / Dou Shou Qi)** web app,
from 0 to 100, that also serves as a **Python learning artifact** (the project
grew out of a numpy Game-of-Life assignment, so the Python core must genuinely
teach 2D numpy arrays, `np.roll`, boolean masks and matplotlib).

## Rules to implement

- 7×9 board; 8 ranked animals per side (elephant 8 … rat 1).
- Orthogonal single-step moves; capture equal-or-lower rank.
- Rat beats elephant; elephant cannot take rat.
- Only the rat enters water; lion/tiger jump straight across a river unless a rat
  blocks the path; water vs land pieces cannot capture each other.
- Enemy trap reduces a piece to rank 0; you cannot enter your own den.
- Win by entering the enemy den, capturing all enemy pieces, or when the
  opponent has no legal move.

## Architecture

- **Shared rules in TypeScript** (`packages/shared/src/jungle.ts`) used by the
  React client and a negamax AI (`jungle-bot.ts`).
- **Python FastAPI backend** (`server-py/`) with an `engine.py` that mirrors the
  TypeScript rules exactly, room/session management (`game.py`), and a `/ws`
  WebSocket protocol (`protocol.ts`).
- **React + Vite client** (`web/`) with a 2D board, a Three.js 3D view, HUD,
  menu, and 4-language i18n (en / zh-TW / zh-CN / ja).
- **Standalone `web/public/play.html`** — the entire game in one file (no build)
  for instant shared preview, served by the backend at `/play.html`.
- **numpy learning core** (`jungle-python/`) re-implementing the rules with numpy
  planes + `np.roll` + boolean masks + matplotlib, cross-checked against
  `engine.py`.

## WebSocket protocol

- Client → server: `join{room,name}`, `move{pieceId,toCol,toRow}`, `rematch`.
- Server → client: `joined{slot,room}`, `peer{connected,name?}`, `phase{phase}`,
  `state{pieces,turn,winner,moveCount}`, `error{message,code?}`.
- Room codes are matched leniently (NFKC + trim + casefold) so “Room 1” and
  “room-1” collide predictably.

## Acceptance

- Local 2P, vs-AI, and online rooms all playable.
- 2D and 3D views render the same state and accept moves.
- Language switch updates the whole UI live.
- `server-py` tests pass; `jungle-python` proves numpy == engine.py.
