// Cell Wars — shared game engine
// Conway's Game of Life, multi-color "Immigration Game" variant.
// Cell values: 0 = dead, 1 = player 1, 2 = player 2.
// Pure functions only -> identical results on server and client.

export type Cell = 0 | 1 | 2
export type Grid = Uint8Array // length = width * height, row-major

export interface Neighborhood {
	alive: number
	c1: number
	c2: number
}

export function createGrid(width: number, height: number): Grid {
	return new Uint8Array(width * height)
}

export function idx(x: number, y: number, width: number): number {
	return y * width + x
}

export function cloneGrid(grid: Grid): Grid {
	return new Uint8Array(grid)
}

/** Count live neighbors around (x,y). wrap = toroidal board. */
export function countNeighbors(
	grid: Grid,
	width: number,
	height: number,
	x: number,
	y: number,
	wrap = true,
): Neighborhood {
	let alive = 0
	let c1 = 0
	let c2 = 0
	for (let dy = -1; dy <= 1; dy++) {
		for (let dx = -1; dx <= 1; dx++) {
			if (dx === 0 && dy === 0) continue
			let nx = x + dx
			let ny = y + dy
			if (wrap) {
				nx = (nx + width) % width
				ny = (ny + height) % height
			} else if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
				continue
			}
			const v = grid[ny * width + nx]
			if (v !== 0) {
				alive++
				if (v === 1) c1++
				else c2++
			}
		}
	}
	return { alive, c1, c2 }
}

/**
 * Advance the grid one generation (Immigration rules):
 * - Live cell with 2 or 3 live neighbors survives (keeps its color).
 * - Dead cell with exactly 3 live neighbors is born; color = majority of the 3.
 * - Otherwise the cell is dead.
 * Ties in a birth favor player 1 (deterministic).
 */
export function step(grid: Grid, width: number, height: number, wrap = true): Grid {
	const next = new Uint8Array(width * height)
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const i = y * width + x
			const cell = grid[i]
			const { alive, c1, c2 } = countNeighbors(grid, width, height, x, y, wrap)
			if (cell !== 0) {
				next[i] = alive === 2 || alive === 3 ? cell : 0
			} else if (alive === 3) {
				next[i] = c1 >= c2 ? 1 : 2
			}
		}
	}
	return next
}

export interface Score {
	p1: number
	p2: number
}

export function score(grid: Grid): Score {
	let p1 = 0
	let p2 = 0
	for (let i = 0; i < grid.length; i++) {
		if (grid[i] === 1) p1++
		else if (grid[i] === 2) p2++
	}
	return { p1, p2 }
}

/** Serialize a grid to a compact base64-ish string for network transport. */
export function encodeGrid(grid: Grid): string {
	let s = ""
	for (let i = 0; i < grid.length; i++) s += grid[i]
	return s
}

export function decodeGrid(s: string): Grid {
	const g = new Uint8Array(s.length)
	for (let i = 0; i < s.length; i++) g[i] = s.charCodeAt(i) - 48
	return g
}

// --- Pattern helpers (used by bots and "insert pattern" tools) ---

export const PATTERNS: Record<string, number[][]> = {
	block: [
		[0, 0],
		[1, 0],
		[0, 1],
		[1, 1],
	],
	blinker: [
		[0, 0],
		[1, 0],
		[2, 0],
	],
	glider: [
		[1, 0],
		[2, 1],
		[0, 2],
		[1, 2],
		[2, 2],
	],
}

/** Stamp a named pattern of `owner` color onto the grid at (ox,oy). Mutates grid. */
export function stampPattern(
	grid: Grid,
	width: number,
	height: number,
	name: keyof typeof PATTERNS | string,
	ox: number,
	oy: number,
	owner: Cell,
	wrap = true,
): void {
	const pts = PATTERNS[name]
	if (!pts) return
	for (const [dx, dy] of pts) {
		let x = ox + dx
		let y = oy + dy
		if (wrap) {
			x = (x + width) % width
			y = (y + height) % height
		} else if (x < 0 || y < 0 || x >= width || y >= height) {
			continue
		}
		grid[y * width + x] = owner
	}
}
