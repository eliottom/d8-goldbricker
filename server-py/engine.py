# -*- coding: utf-8 -*-
"""
Cell Wars - Python game engine (numpy).
A multi-color "Immigration Game" variant of Conway's Game of Life.
Cell values: 0 = dead, 1 = player 1, 2 = player 2.

Same core as the D8 starter.py (vectorized neighbor counting with np.roll +
boolean-mask updates), extended so two colors represent the two players.
"""
from __future__ import annotations

import numpy as np


def create_grid(width: int, height: int) -> np.ndarray:
    """Row-major (h, w); once flattened, index = y * width + x (matches the client)."""
    return np.zeros((height, width), dtype=np.uint8)


def _neighbor_count(mask: np.ndarray, wrap: bool) -> np.ndarray:
    """Count the 8 neighbors of every cell (vectorized version of D8's count_neighbors)."""
    m = mask.astype(np.int16)
    total = np.zeros_like(m)
    if wrap:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                total += np.roll(np.roll(m, dx, axis=0), dy, axis=1)
    else:
        padded = np.pad(m, 1)
        h, w = m.shape
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                total += padded[1 + dx : 1 + dx + h, 1 + dy : 1 + dy + w]
    return total


def step(grid: np.ndarray, wrap: bool = True) -> np.ndarray:
    """Advance one generation (Immigration rules):
      - A live cell with 2 or 3 live neighbors survives (keeps its color).
      - A dead cell with exactly 3 live neighbors is born; color = majority of the 3 neighbors.
      - Ties favor player 1 (so results stay reproducible).
    """
    c1 = _neighbor_count(grid == 1, wrap)
    c2 = _neighbor_count(grid == 2, wrap)
    alive = c1 + c2

    nxt = np.zeros_like(grid)
    survive = (grid != 0) & ((alive == 2) | (alive == 3))
    nxt[survive] = grid[survive]

    born = (grid == 0) & (alive == 3)
    born_color = np.where(c1 >= c2, 1, 2).astype(np.uint8)
    nxt[born] = born_color[born]
    return nxt


def score(grid: np.ndarray) -> dict[str, int]:
    return {"p1": int((grid == 1).sum()), "p2": int((grid == 2).sum())}


def encode_grid(grid: np.ndarray) -> str:
    """Emit a '0'/'1'/'2' string (row-major) that matches the client's decodeGrid."""
    return "".join(map(str, grid.reshape(-1).tolist()))


# --- pattern helpers (for bots / inserting shapes) ---
PATTERNS = {
    "block": [(0, 0), (1, 0), (0, 1), (1, 1)],
    "blinker": [(0, 0), (1, 0), (2, 0)],
    "glider": [(1, 0), (2, 1), (0, 2), (1, 2), (2, 2)],
}


def stamp(grid: np.ndarray, name: str, ox: int, oy: int, owner: int, wrap: bool = True) -> None:
    h, w = grid.shape
    for dx, dy in PATTERNS.get(name, []):
        x, y = ox + dx, oy + dy
        if wrap:
            x, y = x % w, y % h
        elif not (0 <= x < w and 0 <= y < h):
            continue
        grid[y, x] = owner
