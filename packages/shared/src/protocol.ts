// Cell Wars — WebSocket message protocol (shared by server & client)

export interface GameSettings {
	width: number
	height: number
	budget: number
	gens: number
	rounds: number
	wrap: boolean
}

export const DEFAULT_SETTINGS: GameSettings = {
	width: 32,
	height: 32,
	budget: 18,
	gens: 24,
	rounds: 3,
	wrap: true,
}

export type Phase = "lobby" | "place" | "evolve" | "between" | "over"
export type PlayerSlot = 1 | 2

// ---- Client -> Server ----
export type ClientMessage =
	| { t: "join"; room: string; name: string }
	| { t: "place"; cells: number[] } // flat indices to set to this player's color
	| { t: "clear" }
	| { t: "ready" }
	| { t: "rematch" }

// ---- Server -> Client ----
export type ServerMessage =
	| { t: "joined"; slot: PlayerSlot; room: string; settings: GameSettings }
	| { t: "peer"; connected: boolean; name?: string }
	| { t: "phase"; phase: Phase; round: number }
	| { t: "grid"; grid: string; live: { p1: number; p2: number } } // encoded grid
	| { t: "ready"; slot: PlayerSlot; ready: boolean }
	| {
			t: "result"
			round: number
			roundScore: { p1: number; p2: number }
			cumScore: { p1: number; p2: number }
			final: boolean
	  }
	| { t: "error"; message: string }
