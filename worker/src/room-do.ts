// Durable Object for a single online room. This is the Cloudflare mirror of
// server-py/game.py's Room + Session logic, but reusing the SAME shared
// TypeScript rules (packages/shared) that the web client and AI use.
//
// One Durable Object instance == one normalized room code (see src/index.ts,
// which routes /ws?room=CODE to env.ROOM.idFromName(code)).

import { applyMove, initialState, type GameState, type Player } from "@cell-wars/shared"

type Slot = 1 | 2
type Phase = "lobby" | "play" | "over"

interface Session {
	slot: Slot
	name: string
}

export interface Env {
	ROOM: DurableObjectNamespace
	DB?: D1Database
	ARCHIVE?: R2Bucket
}

export class RoomDO {
	private sessions = new Map<WebSocket, Session>()
	private state: GameState = initialState()
	private phase: Phase = "lobby"
	private names: Partial<Record<Slot, string>> = {}
	private roomId = ""
	private startedAt = 0

	constructor(
		private readonly ctx: DurableObjectState,
		private readonly env: Env,
	) {
		void this.ctx
		void this.env
	}

	async fetch(req: Request): Promise<Response> {
		const url = new URL(req.url)
		this.roomId = url.searchParams.get("room") || this.roomId
		if (req.headers.get("Upgrade") !== "websocket") {
			return new Response("expected websocket", { status: 426 })
		}
		const pair = new WebSocketPair()
		const client = pair[0]
		const server = pair[1]
		server.accept()
		this.wire(server)
		return new Response(null, { status: 101, webSocket: client })
	}

	private wire(ws: WebSocket): void {
		ws.addEventListener("message", (ev: MessageEvent) => {
			let msg: Record<string, unknown>
			try {
				msg = JSON.parse(typeof ev.data === "string" ? ev.data : "")
			} catch {
				return
			}
			this.handle(ws, msg)
		})
		ws.addEventListener("close", () => this.disconnect(ws))
		ws.addEventListener("error", () => this.disconnect(ws))
	}

	private send(ws: WebSocket, msg: unknown): void {
		try {
			ws.send(JSON.stringify(msg))
		} catch {
			/* socket already gone */
		}
	}

	private broadcast(msg: unknown): void {
		for (const ws of this.sessions.keys()) this.send(ws, msg)
	}

	private stateMsg() {
		const s = this.state
		return {
			t: "state",
			pieces: s.pieces.filter((p) => p.alive),
			turn: s.turn,
			winner: s.winner,
			moveCount: s.moveCount,
		}
	}

	private freeSlot(): Slot | null {
		const taken = new Set([...this.sessions.values()].map((x) => x.slot))
		if (!taken.has(1)) return 1
		if (!taken.has(2)) return 2
		return null
	}

	private wsForSlot(slot: Slot): WebSocket | undefined {
		for (const [ws, s] of this.sessions) if (s.slot === slot) return ws
		return undefined
	}

	private handle(ws: WebSocket, msg: Record<string, unknown>): void {
		switch (msg?.t) {
			case "join":
				this.join(ws, msg)
				break
			case "move":
				this.move(ws, msg)
				break
			case "rematch":
				this.rematch(ws)
				break
			default:
				this.send(ws, { t: "error", message: "unknown message", code: "bad_message" })
		}
	}

	private join(ws: WebSocket, msg: Record<string, unknown>): void {
		const slot = this.freeSlot()
		if (slot === null) {
			this.send(ws, { t: "error", message: "room is full", code: "room_full" })
			return
		}
		const name = String(msg?.name || `Player ${slot}`)
		this.sessions.set(ws, { slot, name })
		this.names[slot] = name
		void this.recordUser(name)
		this.send(ws, { t: "joined", slot, room: this.roomId })

		const other: Slot = slot === 1 ? 2 : 1
		const otherWs = this.wsForSlot(other)
		if (otherWs) {
			this.send(ws, { t: "peer", connected: true, name: this.names[other] })
			this.send(otherWs, { t: "peer", connected: true, name })
		} else {
			this.send(ws, { t: "peer", connected: false })
		}

		if (this.sessions.size === 2) {
			this.phase = "play"
			this.startedAt = Date.now()
			this.broadcast({ t: "phase", phase: this.phase })
			this.broadcast(this.stateMsg())
		} else {
			this.send(ws, { t: "phase", phase: "lobby" })
		}
	}

	private move(ws: WebSocket, msg: Record<string, unknown>): void {
		const sess = this.sessions.get(ws)
		if (!sess) {
			this.send(ws, { t: "error", message: "not in a room", code: "no_room" })
			return
		}
		if (this.phase !== "play") {
			this.send(ws, { t: "error", message: "not started", code: "not_started" })
			return
		}
		const pieceId = String(msg?.pieceId ?? "")
		const toCol = Number(msg?.toCol)
		const toRow = Number(msg?.toRow)
		if (!pieceId || Number.isNaN(toCol) || Number.isNaN(toRow)) {
			this.send(ws, { t: "error", message: "bad move", code: "bad_message" })
			return
		}
		const res = applyMove(this.state, sess.slot as Player, pieceId, toCol, toRow)
		if (!res.ok) {
			this.send(ws, { t: "error", message: res.error ?? "illegal_move", code: res.error })
			return
		}
		this.state = res.state
		this.broadcast(this.stateMsg())
		if (this.state.winner) {
			this.phase = "over"
			this.broadcast({ t: "phase", phase: "over" })
			void this.recordResult()
		}
	}

	private rematch(ws: WebSocket): void {
		if (!this.sessions.has(ws)) {
			this.send(ws, { t: "error", message: "not in a room", code: "no_room" })
			return
		}
		this.state = initialState()
		this.phase = this.sessions.size === 2 ? "play" : "lobby"
		if (this.phase === "play") this.startedAt = Date.now()
		this.broadcast({ t: "phase", phase: this.phase })
		this.broadcast(this.stateMsg())
	}

	// ---- Persistence (Cloudflare D1 + R2) --------------------------------
	// Fire-and-forget and guarded, so local dev without bindings still works.
	private async recordUser(name: string): Promise<void> {
		if (!this.env.DB || !name) return
		const now = Date.now()
		try {
			await this.env.DB.prepare(
				`INSERT INTO users (name, first_seen, last_seen, games_played, wins)
				 VALUES (?1, ?2, ?2, 0, 0)
				 ON CONFLICT(name) DO UPDATE SET last_seen = ?2`,
			)
				.bind(name, now)
				.run()
		} catch {
			/* persistence is best-effort */
		}
	}

	private async recordResult(): Promise<void> {
		const now = Date.now()
		const winnerSlot = this.state.winner as Slot
		const winnerName = this.names[winnerSlot] ?? null
		const loserName = this.names[(winnerSlot === 1 ? 2 : 1) as Slot] ?? null
		const id = `${this.roomId}-${now}`
		if (this.env.DB) {
			try {
				await this.env.DB.prepare(
					`INSERT INTO games
					   (id, room, player1, player2, winner_slot, winner_name, moves, started_at, finished_at)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				)
					.bind(
						id,
						this.roomId,
						this.names[1] ?? null,
						this.names[2] ?? null,
						winnerSlot,
						winnerName,
						this.state.moveCount,
						this.startedAt || null,
						now,
					)
					.run()
				if (winnerName) {
					await this.env.DB.prepare(
						`UPDATE users SET wins = wins + 1, games_played = games_played + 1 WHERE name = ?`,
					)
						.bind(winnerName)
						.run()
				}
				if (loserName) {
					await this.env.DB.prepare(
						`UPDATE users SET games_played = games_played + 1 WHERE name = ?`,
					)
						.bind(loserName)
						.run()
				}
			} catch {
				/* best-effort */
			}
		}
		if (this.env.ARCHIVE) {
			try {
				await this.env.ARCHIVE.put(
					`games/${id}.json`,
					JSON.stringify({
						id,
						room: this.roomId,
						names: this.names,
						winnerSlot,
						winnerName,
						moves: this.state.moveCount,
						startedAt: this.startedAt,
						finishedAt: now,
						pieces: this.state.pieces,
					}),
				)
			} catch {
				/* best-effort */
			}
		}
	}

	private disconnect(ws: WebSocket): void {
		if (!this.sessions.has(ws)) return
		this.sessions.delete(ws)
		this.phase = "lobby"
		for (const other of this.sessions.keys()) {
			this.send(other, { t: "peer", connected: false })
			this.send(other, { t: "phase", phase: "lobby" })
		}
	}
}
