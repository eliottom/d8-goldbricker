# -*- coding: utf-8 -*-
"""Conway's Game of Life — the D8 numpy learning core.

This is the *original* assignment target: learn four Python/numpy ideas.
  (1) a 2D grid as an np.ndarray
  (2) vectorised neighbour counting with np.roll (vs an explicit loop)
  (3) boolean-mask update rules (born / survive)
  (4) matplotlib visualisation (snapshot / animation / population chart)

Run: python3 starter.py   -> writes life_snapshot.png, life.gif, population.png
"""
from __future__ import annotations

import numpy as np


# (1) 2D grid as an np.ndarray -------------------------------------------------
def random_grid(h: int, w: int, p: float = 0.2, seed: int | None = 0) -> np.ndarray:
    """Return an (h, w) grid of 0/1 int8 cells; each cell alive with prob p."""
    rng = np.random.default_rng(seed)
    return (rng.random((h, w)) < p).astype(np.int8)


# (2) vectorised neighbour counting -------------------------------------------
def count_neighbors(grid: np.ndarray) -> np.ndarray:
    """Count the 8 neighbours of every cell at once using np.roll (toroidal).

    This is the key idea: shift the WHOLE board in each of the 8 directions and
    add, instead of looping over cells.
    """
    total = np.zeros_like(grid)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            total = total + np.roll(np.roll(grid, dy, axis=0), dx, axis=1)
    return total


def count_neighbors_loop(grid: np.ndarray) -> np.ndarray:
    """The same result computed with explicit Python loops (for contrast)."""
    h, w = grid.shape
    out = np.zeros_like(grid)
    for i in range(h):
        for j in range(w):
            s = 0
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0:
                        continue
                    s += int(grid[(i + dy) % h, (j + dx) % w])
            out[i, j] = s
    return out


# (3) boolean-mask update rules -----------------------------------------------
def update_grid(grid: np.ndarray) -> np.ndarray:
    """Apply Conway's rules to the whole board with boolean masks.

    born:    a dead cell with exactly 3 neighbours becomes alive
    survive: a live cell with 2 or 3 neighbours stays alive
    """
    n = count_neighbors(grid)
    alive = grid == 1
    born = (~alive) & (n == 3)
    survive = alive & ((n == 2) | (n == 3))
    return (born | survive).astype(np.int8)


# (4) visualisation ------------------------------------------------------------
def simulate(grid: np.ndarray, steps: int):
    """Return (frames, population) recorded over `steps` generations."""
    frames = [grid.copy()]
    population = [int(grid.sum())]
    for _ in range(steps):
        grid = update_grid(grid)
        frames.append(grid.copy())
        population.append(int(grid.sum()))
    return frames, population


def show_snapshots(frames, path: str = "life_snapshot.png") -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    picks = [0, len(frames) // 3, (2 * len(frames)) // 3, len(frames) - 1]
    fig, axes = plt.subplots(1, len(picks), figsize=(3 * len(picks), 3))
    for ax, k in zip(axes, picks):
        ax.imshow(frames[k], cmap="binary", interpolation="nearest")
        ax.set_title(f"gen {k}")
        ax.axis("off")
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)


def animate(frames, path: str = "life.gif") -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib import animation

    fig, ax = plt.subplots(figsize=(4, 4))
    ax.axis("off")
    im = ax.imshow(frames[0], cmap="binary", interpolation="nearest")

    def step(k):
        im.set_data(frames[k])
        ax.set_title(f"gen {k}")
        return [im]

    anim = animation.FuncAnimation(fig, step, frames=len(frames), interval=120)
    anim.save(path, writer=animation.PillowWriter(fps=8))
    plt.close(fig)


def population_chart(population, path: str = "population.png") -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(6, 3.2))
    ax.plot(population, color="#4c9dff")
    ax.set_xlabel("generation")
    ax.set_ylabel("live cells")
    ax.set_title("Population over time")
    ax.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig(path, dpi=120)
    plt.close(fig)


def _self_check() -> None:
    g = random_grid(20, 20, seed=1)
    assert np.array_equal(count_neighbors(g), count_neighbors_loop(g)), "vec != loop"
    # A blinker oscillates with period 2.
    blink = np.zeros((5, 5), dtype=np.int8)
    blink[2, 1:4] = 1
    assert np.array_equal(update_grid(update_grid(blink)), blink)
    print("self-check OK: vectorised == loop, blinker period-2")


def main() -> None:
    _self_check()
    grid = random_grid(40, 40, p=0.25, seed=0)
    frames, population = simulate(grid, steps=60)
    show_snapshots(frames)
    animate(frames)
    population_chart(population)
    print(f"Wrote life_snapshot.png, life.gif ({len(frames)} frames), population.png")


if __name__ == "__main__":
    main()
