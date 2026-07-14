# Jungle Clash 🐯 — English

[English](./README.en.md) · [繁體中文](./README.zh-TW.md) · [简体中文](./README.zh-CN.md) · [日本語](./README.ja.md)

Jungle Chess (Dou Shou Qi) played in your browser: local 2-player, vs AI, or in
an online room. 2D + optional 3D board, 4-language UI.

## System architecture

- **Client:** React 18 + TypeScript + Vite (`web/`); optional Three.js 3D view.
- **Shared rules:** TypeScript in `packages/shared/src/jungle.ts` (used by both
  the UI and the AI in `jungle-bot.ts`).
- **Backend:** Python + FastAPI + WebSockets in `server-py/`; `engine.py` mirrors
  the TypeScript rules and is unit-tested.
- **Standalone:** `web/public/play.html` is the whole game in one file, served at
  `/play.html` for a zero-build shared preview.
- **Python learning core:** `jungle-python/` (numpy + matplotlib) and
  `D8_conway_game_of_life/` (the original Game-of-Life core).

## Tech stack

React, TypeScript, Vite, Three.js, Python, FastAPI, WebSockets, numpy, matplotlib,
GitHub Codespaces devcontainer.

## The board

7 columns × 9 rows. Your den sits at the centre of your back row; two traps flank
it. A 2×3 river (water) fills the middle of the board on each side of the centre
column.

```
row 0  . . t D t . .     <- Player 2 (Red) back row; D = den, t = trap
row 1  . . . t . . .
row 2  . . . . . . .
row 3  . ~ ~ . ~ ~ .     <- ~ = water (river)
row 4  . ~ ~ . ~ ~ .
row 5  . ~ ~ . ~ ~ .
row 6  . . . . . . .
row 7  . . . t . . .
row 8  . . t D t . .     <- Player 1 (Blue) back row
```

## Pieces and ranks

🐘 elephant 8 > 🦁 lion 7 > 🐯 tiger 6 > 🐆 leopard 5 > 🐺 wolf 4 > 🐕 dog 3 >
🐱 cat 2 > 🐭 rat 1.

## How to move

- On your turn, move exactly one of your pieces **one square** up, down, left or
  right (never diagonally).
- **Rat** may also move into and out of the **water**.
- **Lion** and **Tiger** may **jump** over a river in a straight line, landing on
  the first non-water square — **unless** a rat (either side) is standing in the
  water on that path, which blocks the jump.

## How to capture

- Move onto a square occupied by an **enemy** piece of **equal or lower rank** to
  capture it.
- **Special:** the **rat (1) captures the elephant (8)**, but the elephant may
  **not** capture the rat.
- **Water rule:** a rat in the water can neither capture nor be captured by a
  piece on land (and vice-versa). Two rats both in the water can capture each
  other.
- **Trap rule:** any piece standing on an **enemy trap** temporarily has rank 0,
  so *any* of the trap owner's pieces can capture it there — even a cat taking an
  elephant.

## How you win or lose (be precise)

You **win** the moment **any one** of these happens on your move:

1. **Den invasion:** you move a piece into the **opponent's den**. Instant win.
2. **Annihilation:** your move captures the opponent's **last** piece.
3. **No-move stalemate:** after your move it is the opponent's turn and they have
   **no legal move at all** — they lose, you win.

You **lose** if the opponent achieves any of the above, i.e. they enter **your**
den, capture **all** your pieces, or you are left with **no legal move** on your
turn. There is no draw.

## Play

```bash
./dev.sh        # React (:5173) + FastAPI (:8787)
./share.sh      # Python-only: http://localhost:8787/play.html
```

See the [main README](./README.md) for Codespaces sharing, tests, and the Python
learning core.
