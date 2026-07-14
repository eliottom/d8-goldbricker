// Cloudflare Worker entry. Serves the online WebSocket backend for Jungle
// Clash. The static frontend is served separately by Cloudflare Pages; point
// the Pages build at this Worker with VITE_WS_URL=wss://<worker>/ws.
//
// Routing: /ws?room=CODE upgrades to a WebSocket handled by one Durable Object
// per normalized room code, so each room keeps its own authoritative state.

import { RoomDO } from "./room-do"

export { RoomDO }

export interface Env {
	ROOM: DurableObjectNamespace
	DB?: D1Database
	ARCHIVE?: R2Bucket
}

// Match server-py/game.py: NFKC, trim, casefold (lowercase).
function normalizeRoomId(raw: string): string {
	return raw.normalize("NFKC").trim().toLowerCase()
}

export default {
	async fetch(req: Request, env: Env): Promise<Response> {
		const url = new URL(req.url)

		if (url.pathname === "/health") {
			return new Response("ok", { headers: { "content-type": "text/plain" } })
		}

		if (url.pathname === "/ws") {
			if (req.headers.get("Upgrade") !== "websocket") {
				return new Response("expected websocket upgrade", { status: 426 })
			}
			const room = normalizeRoomId(url.searchParams.get("room") || "")
			if (!room) return new Response("missing ?room=", { status: 400 })
			const id = env.ROOM.idFromName(room)
			const stub = env.ROOM.get(id)
			// Forward with the normalized room so the DO can echo it back.
			const fwd = new URL(req.url)
			fwd.searchParams.set("room", room)
			return stub.fetch(new Request(fwd.toString(), req))
		}

		return new Response("Jungle Clash \u2014 Cloudflare Worker. Connect to /ws?room=CODE", {
			headers: { "content-type": "text/plain" },
		})
	},
}
