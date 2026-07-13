import { createGrid, step, score, stampPattern, countNeighbors } from "./packages/shared/src/engine.ts"

function assert(cond: boolean, msg: string) {
	if (!cond) throw new Error("FAIL: " + msg)
	console.log("ok - " + msg)
}

const W = 10, H = 10

// 1) Blinker oscillates with period 2 (non-wrap to keep it simple, centered)
let g = createGrid(W, H)
stampPattern(g, W, H, "blinker", 4, 4, 1, false) // horizontal at y=4: (4,4)(5,4)(6,4)? blinker pts are [[0,0],[1,0],[2,0]]
const s0 = score(g)
let g1 = step(g, W, H, false)
let g2 = step(g1, W, H, false)
assert(s0.p1 === 3, "blinker starts with 3 live")
assert(score(g1).p1 === 3, "blinker still 3 after 1 step")
// after 2 steps returns to original
let same = true
for (let i = 0; i < g.length; i++) if (g[i] !== g2[i]) same = false
assert(same, "blinker period 2 (returns to start)")

// 2) Block is still life
let b = createGrid(W, H)
stampPattern(b, W, H, "block", 2, 2, 1, false)
let b1 = step(b, W, H, false)
let stable = true
for (let i = 0; i < b.length; i++) if (b[i] !== b1[i]) stable = false
assert(stable, "block is a still life")

// 3) Glider translates (population stays 5 on toroidal board)
let gl = createGrid(W, H)
stampPattern(gl, W, H, "glider", 1, 1, 1, true)
let cur = gl
for (let i = 0; i < 4; i++) cur = step(cur, W, H, true)
assert(score(cur).p1 === 5, "glider keeps 5 cells after 4 steps")

// 4) Immigration: dead cell born from majority color
// place 2 red + 1 blue around an empty cell -> born red (majority)
let im = createGrid(W, H)
im[1 * W + 5] = 2 // red above
im[3 * W + 5] = 2 // red below
im[2 * W + 4] = 1 // blue left
// cell (5,2) has neighbors: (5,1)=red,(5,3)=red,(4,2)=blue => 3 neighbors, majority red
const nb = countNeighbors(im, W, H, 5, 2, false)
assert(nb.alive === 3 && nb.c2 === 2 && nb.c1 === 1, "target has 3 neighbors, 2 red 1 blue")
let im1 = step(im, W, H, false)
assert(im1[2 * W + 5] === 2, "dead cell born as red (majority color)")

console.log("\nALL ENGINE TESTS PASSED")
