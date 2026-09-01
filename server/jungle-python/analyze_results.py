"""Analyse finished Jungle Clash games with the SAME numpy toolkit as D8.

This ties the Cloudflare D1/R2 persistence layer back to the D8 learning core:
game results are loaded into numpy arrays and summarised with vectorised ops +
matplotlib -- exactly the ideas from D8_conway_game_of_life.

Usage:
    # From an R2 export or `wrangler d1 execute ... --json` dump:
    python3 analyze_results.py results.json

    # No file -> runs on synthetic sample data (so it is always runnable):
    python3 analyze_results.py

Input JSON may be either a plain list of game records, or an object with a
"results"/"games" key (matching D1's --json output). Each record needs at least
"player1", "player2", "winner_name" and "moves".
"""
from __future__ import annotations

import json
import sys

import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402


def sample_games(n: int = 60, seed: int = 0) -> list[dict]:
    """Deterministic synthetic games so the script always has data to chew on."""
    rng = np.random.default_rng(seed)
    names = np.array(["Aoi", "Ren", "Mei", "Kai"])
    p1 = rng.integers(0, len(names), n)
    # ensure player2 != player1
    p2 = (p1 + rng.integers(1, len(names), n)) % len(names)
    moves = rng.integers(10, 80, n)
    winner_is_p1 = rng.random(n) < 0.5
    games = []
    for i in range(n):
        w = names[p1[i]] if winner_is_p1[i] else names[p2[i]]
        games.append(
            {
                "player1": str(names[p1[i]]),
                "player2": str(names[p2[i]]),
                "winner_name": str(w),
                "moves": int(moves[i]),
            }
        )
    return games


def load(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        data = data.get("results") or data.get("games") or []
    return data


def main() -> None:
    games = load(sys.argv[1]) if len(sys.argv) > 1 else sample_games()
    if not games:
        print("no games to analyse")
        return

    players = sorted({g["player1"] for g in games} | {g["player2"] for g in games})
    idx = {p: i for i, p in enumerate(players)}
    n = len(players)

    # Vectorised tallies (numpy arrays, D8-style).
    played = np.zeros(n, dtype=np.int64)
    wins = np.zeros(n, dtype=np.int64)
    moves = np.array([g["moves"] for g in games], dtype=np.int64)

    for g in games:
        played[idx[g["player1"]]] += 1
        played[idx[g["player2"]]] += 1
        w = g.get("winner_name")
        if w in idx:
            wins[idx[w]] += 1

    win_rate = np.divide(wins, played, out=np.zeros(n, float), where=played > 0)

    print(
        f"games: {len(games)}   avg moves: {moves.mean():.1f}   "
        f"median: {np.median(moves):.0f}   max: {int(moves.max())}"
    )
    order = np.argsort(-win_rate)
    for i in order:
        print(
            f"  {players[i]:<10} played={int(played[i]):>3} "
            f"wins={int(wins[i]):>3} win_rate={win_rate[i] * 100:5.1f}%"
        )

    fig, ax = plt.subplots(figsize=(7, 4))
    ax.bar(np.array(players)[order], win_rate[order] * 100, color="#36d399")
    ax.set_ylabel("win rate (%)")
    ax.set_ylim(0, 100)
    ax.set_title("Jungle Clash \u2014 win rate by player")
    fig.tight_layout()
    fig.savefig("win_rates.png", dpi=110)
    print("wrote win_rates.png")


if __name__ == "__main__":
    main()
