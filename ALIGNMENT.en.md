# Project alignment with the D8 assignment

**Languages:** [English](./ALIGNMENT.en.md) · [繁體中文](./ALIGNMENT.zh-TW.md) · [简体中文](./ALIGNMENT.zh-CN.md) · [日本語](./ALIGNMENT.ja.md)

Reference: **D8_conway_game_of_life** (Conway's Game of Life — the numpy learning
core of the original assignment).

## The graded core never changes

The assignment deliverable is the **Python / numpy learning core** — the four
ideas spelled out in `D8_conway_game_of_life/README.md`:

1. a 2D grid as an `np.ndarray`
2. vectorised neighbour counting with `np.roll`
3. boolean-mask update rules (`&`, `|`, `~`, `.astype`)
4. matplotlib visualisation (snapshots, GIF, charts)

Those ideas live in two places and must stay central:

- `D8_conway_game_of_life/` — the original Game of Life (unchanged).
- `jungle-python/` — the Jungle Chess re-expression of the **same four ideas**
  (numpy piece-planes, `np.roll` reachability, boolean masks, matplotlib).

Everything else in the repo is the **optional extension** and must never
replace or hide that core.

## How each recent feature maps back to the core

| Feature | What it is | Tie back to the D8 core |
|---|---|---|
| 3D board (Three.js) | presentation only | reads the same `packages/shared` rules that mirror `jungle-python` |
| Movement hints | UX only | uses the existing `legalDestinations` rule helper — no new rules |
| Online rooms (Workers + Durable Objects) | networking | the Worker **imports** the shared rules; zero rule logic is duplicated |
| D1 / R2 persistence | storage | saved results are analysed with numpy in `jungle-python/analyze_results.py` |

## Guardrail for future work

Before adding anything, ask: **does this keep the numpy core central and
runnable?** New data (e.g. saved game results) should flow *back into* numpy
analysis, not away from it. `jungle-python/analyze_results.py` demonstrates this
exactly: it loads D1/R2 game records into numpy arrays and summarises them with
vectorised operations + a matplotlib chart — the same toolkit as D8.

So the dependency direction is always:

```
D8 numpy ideas  ->  jungle-python (numpy core)  ->  packages/shared (rules)
                                                    ->  web (2D/3D UI)
                                                    ->  worker (online + D1/R2)
                          analyze_results.py  <-  D1/R2 game data
```

The arrows never point *into* the numpy core in a way that would make it depend
on the web app, so the assignment core stays self-contained and gradable on its
own.
