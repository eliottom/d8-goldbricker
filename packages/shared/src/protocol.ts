// Jungle Chess — WebSocket message protocol (shared by server & client).

import type { Animal, Piece, Player } from "./jungle"

export type Phase = "lobby" | "play" | "over"
export type PlayerSlot = 1 | 2

// A capture event, surfaced so clients can animate / log it.
export interface CaptureInfo {
	animal: Animal
	owner: Player
}

// ---- Client -> Server ----
export type ClientMessage =
	| { t: "join"; room: string; name: string }
	| { t: "move"; pieceId: string; toCol: number; toRow: number }
	| { t: "rematch" }

// ---- Server -> Client ----
export type ServerMessage =
	| { t: "joined"; slot: PlayerSlot; room: string }
	| { t: "peer"; connected: boolean; name?: string }
	| { t: "phase"; phase: Phase }
	| {
			t: "state"
			pieces: Piece[]
			turn: Player
			winner: Player | 0
			moveCount: number
			lastCapture?: CaptureInfo
	  }
	| { t: "error"; message: string; code?: string }
