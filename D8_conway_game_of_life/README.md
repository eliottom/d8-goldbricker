# D8 — Conway's Game of Life (Python / numpy learning core)

This is the original assignment. The point is **not** the game itself but four
Python/numpy ideas you will reuse everywhere:

1. **A 2D grid as an `np.ndarray`** — `random_grid()` returns an `int8` array and
   we index it as `grid[i, j]`.
2. **Vectorised neighbour counting with `np.roll`** — `count_neighbors()` shifts
   the whole board in 8 directions and sums, instead of looping cell by cell.
   `count_neighbors_loop()` is the explicit-loop version for comparison.
3. **Boolean-mask update rules** — `update_grid()` computes `born` and `survive`
   masks with `&`, `|`, `~` and combines them with `.astype(np.int8)`.
4. **matplotlib visualisation** — `show_snapshots()`, `animate()` (a GIF via
   `FuncAnimation`) and `population_chart()`.

> Key idea: update the **whole board at once** with array operations rather than
> a per-cell Python loop.

## Run

```bash
pip install -r requirements.txt
python3 starter.py
# -> life_snapshot.png, life.gif, population.png  (+ a self-check)
```

## Extension / challenge

The multiplayer web game in this repo (**Jungle Clash**) is the *extension*
challenge built on top of these ideas. Its Python learning core lives in
[`../jungle-python/`](../jungle-python/), which re-expresses the same four cores
(numpy planes, `np.roll`, boolean masks, matplotlib) for Jungle Chess.
