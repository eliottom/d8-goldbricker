# -*- coding: utf-8 -*-
"""Core idea (4): because the board is just numpy arrays, visualising it with
matplotlib is easy. Mirrors the GoL assignment's outputs (a snapshot, an
animated GIF, and a line chart), plus a mobility heatmap.

Run: python3 visualize.py
Produces: board_snapshot.png, selfplay.gif, material_over_time.png,
          mobility_heatmap.png
"""
from __future__ import annotations

import random

import matplotlib

matplotlib.use("Agg")  # headless / file output
import matplotlib.pyplot as plt  # noqa: E402
from matplotlib import animation  # noqa: E402
from matplotlib.colors import ListedColormap  # noqa: E402
import numpy as np  # noqa: E402

import jungle_np as J  # noqa: E402
import policy_np as P  # noqa: E402

# Terrain codes: 0 land, 1 water, 2 trap, 3 den.
LAND, WATER_C, TRAP_C, DEN_C = 0, 1, 2, 3
TERRAIN_CMAP = ListedColormap(["#20303a", "#12507a", "#5a3a12", "#4a2a5a"])
P1_COLOR, P2_COLOR = "#4c9dff", "#ff6b5e"
# Short labels for pieces by rank (emoji rarely render in mpl fonts).
ABBR = {8: "Ele", 7: "Lion", 6: "Tig", 5: "Leo", 4: "Wolf", 3: "Dog", 2: "Cat", 1: "Rat"}


def terrain_grid() -> np.ndarray:
    g = np.full((J.ROWS, J.COLS), LAND, dtype=np.int8)
    g[J.WATER] = WATER_C
    g[J.TRAP1 | J.TRAP2] = TRAP_C
    g[J.DEN1 | J.DEN2] = DEN_C
    return g


def draw_board(ax, state: J.StateNP, title: str = "") -> None:
    ax.clear()
    ax.imshow(terrain_grid(), cmap=TERRAIN_CMAP, vmin=0, vmax=3)
    ax.set_xticks(range(J.COLS))
    ax.set_yticks(range(J.ROWS))
    ax.set_xticks(np.arange(-0.5, J.COLS, 1), minor=True)
    ax.set_yticks(np.arange(-0.5, J.ROWS, 1), minor=True)
    ax.grid(which="minor", color="#0d0f14", linewidth=1)
    ax.tick_params(which="both", length=0)
    for (r, c) in np.argwhere(state.owner != 0):
        r, c = int(r), int(c)
        owner = int(state.owner[r, c])
        rk = int(state.rank[r, c])
        color = P1_COLOR if owner == 1 else P2_COLOR
        ax.add_patch(plt.Circle((c, r), 0.38, color=color, zorder=2))
        ax.text(c, r, ABBR[rk], ha="center", va="center", fontsize=7,
                color="#0d0f14", fontweight="bold", zorder=3)
    if title:
        ax.set_title(title, fontsize=10)


def self_play(seed: int = 7, max_plies: int = 200):
    """Return (states, mat1, mat2, mobility) recorded from a self-play game."""
    rng = random.Random(seed)
    state = J.initial_state()
    states = [state]
    mat1 = [J.material(state, 1)]
    mat2 = [J.material(state, 2)]
    mobility = np.zeros((J.ROWS, J.COLS), dtype=float)
    for _ in range(max_plies):
        player = state.turn
        for m in J.legal_moves(state, player):
            mobility[m["toRow"], m["toCol"]] += 1
        mv = P.choose_move(state, player, rng)
        if mv is None:
            break
        state = J.apply_move(state, player, mv["pieceId"], mv["toCol"], mv["toRow"])
        states.append(state)
        mat1.append(J.material(state, 1))
        mat2.append(J.material(state, 2))
        if state.winner:
            break
    return states, mat1, mat2, mobility


def main() -> None:
    states, mat1, mat2, mobility = self_play()
    winner = states[-1].winner
    wtxt = {0: "draw/cap", 1: "Player 1", 2: "Player 2"}[winner]

    # 1) Snapshot of the initial position.
    fig, ax = plt.subplots(figsize=(4.2, 5.2))
    draw_board(ax, states[0], "Jungle Chess — initial position")
    fig.tight_layout()
    fig.savefig("board_snapshot.png", dpi=120)
    plt.close(fig)

    # 2) Animated GIF of the self-play game (FuncAnimation, like GoL life.gif).
    fig, ax = plt.subplots(figsize=(4.2, 5.2))

    def frame(i):
        draw_board(ax, states[i], f"self-play  ply {i}/{len(states) - 1}  winner: {wtxt}")
        return []

    anim = animation.FuncAnimation(fig, frame, frames=len(states), interval=350)
    anim.save("selfplay.gif", writer=animation.PillowWriter(fps=3))
    plt.close(fig)

    # 3) Material-over-time line chart.
    fig, ax = plt.subplots(figsize=(6, 3.4))
    ax.plot(mat1, label="Player 1", color=P1_COLOR)
    ax.plot(mat2, label="Player 2", color=P2_COLOR)
    ax.set_xlabel("ply")
    ax.set_ylabel("total rank on board")
    ax.set_title("Material over time")
    ax.legend()
    ax.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig("material_over_time.png", dpi=120)
    plt.close(fig)

    # 4) Mobility heatmap (how often each square was a legal destination).
    fig, ax = plt.subplots(figsize=(4.2, 5.2))
    im = ax.imshow(mobility, cmap="magma")
    ax.set_title("Mobility heatmap (legal-destination frequency)")
    fig.colorbar(im, ax=ax, shrink=0.8)
    fig.tight_layout()
    fig.savefig("mobility_heatmap.png", dpi=120)
    plt.close(fig)

    print(f"Wrote board_snapshot.png, selfplay.gif ({len(states)} frames), "
          f"material_over_time.png, mobility_heatmap.png. Winner: {wtxt}.")


if __name__ == "__main__":
    main()
