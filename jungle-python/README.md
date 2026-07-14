# Jungle Chess — Python Learning Core (`jungle-python/`)

This package re-expresses the Jungle Chess (鬥獸棋 / Dou Shou Qi) rules using the
**exact same four Python/numpy ideas** as the D8 Conway's Game of Life
assignment. The goal is that the game is not just *fun*, but that its Python
side is a genuine numpy learning artifact — satisfying the original
`README.md` requirement.

## The four cores (same as D8 GoL)

| Core | GoL (`starter.py`) | Jungle (`jungle_np.py`) |
|---|---|---|
| ① 2D grid as `np.ndarray` | `random_grid()` → `grid[i, j]` | `initial_state()` → `owner` / `rank` int8 planes |
| ② Vectorised neighbours via `np.roll` | `count_neighbors()` | `shift()` + `step_move_targets()` shift whole planes to align source→destination |
| ③ Boolean-mask update rules (`&` `\|` `~`) | `update_grid()` born/survive masks | `_capture_ok_plane()` / `effective_rank_plane()` capture & trap masks |
| ④ matplotlib visualisation | `show_snapshots()` / `animate()` | `visualize.py` snapshot / GIF / line chart / heatmap |

The key sentence from the GoL README — *“update the whole board at once with
array operations instead of a per-cell Python loop”* — is applied here to move
generation: instead of looping over pieces, we shift the `owner`/`rank` planes
in each of the four directions and combine them with boolean masks.

## Files

```
jungle-python/
├─ jungle_np.py          # numpy rules engine (vectorised + a loop version for contrast)
├─ policy_np.py          # small heuristic policy for self-play
├─ visualize.py          # matplotlib: snapshot / GIF / material chart / heatmap
├─ test_equivalence.py   # proves numpy == server-py/engine.py, and vec == loop
└─ requirements.txt      # numpy / matplotlib / pillow
```

## How the vectorised move generation works

`shift(a, dr, dc)` is the np.roll trick with the wrapped edge zeroed, so
`shift(a, dr, dc)[r, c] == a[r - dr, c - dc]`. For each of the 4 directions we
bring the *source* cell's owner/rank/water flags onto the *destination* cell,
then a single boolean expression decides legality for the entire board:

```python
legal = src_is_mine & terrain_ok & (~own_den) & (empty | (enemy & can_capture))
```

`can_capture` itself is boolean-mask algebra over rank planes (rat beats
elephant, elephant loses to rat, equal/lower rank captured, enemy-trap → rank 0,
water vs land can't fight). The only explicit loop is the Lion/Tiger river
**jump**, a variable-length scan that genuinely does not vectorise — it is
isolated in `_jump_moves()` and clearly labelled.

## Run

```bash
cd jungle-python
pip install -r requirements.txt
python3 test_equivalence.py   # -> OK: 60 random games, ~12.9k plies cross-checked
python3 visualize.py          # -> board_snapshot.png, selfplay.gif, material_over_time.png, mobility_heatmap.png
```

## Relationship to the rest of the repo

- `packages/shared/src/jungle.ts` — the TypeScript rules used by the web client.
- `server-py/engine.py` — a straight (loop-based) Python mirror used by the
  FastAPI server; `test_equivalence.py` checks `jungle_np.py` against it so the
  numpy version is provably the same game.
- `jungle-python/` (this folder) — the **Python-learning** presentation of the
  same rules: numpy planes, `np.roll`, boolean masks, matplotlib.
