import {
	COLS,
	ROWS,
	EMOJI_OF,
	pieceAt,
	terrainKind,
	type GameState,
} from "@cell-wars/shared"

export interface Coord {
	col: number
	row: number
}

interface BoardProps {
	state: GameState
	selected: Coord | null
	legal: Coord[]
	hints: Coord[]
	flip: boolean
	onCell: (col: number, row: number) => void
}

export default function Board({ state, selected, legal, hints, flip, onCell }: BoardProps) {
	const rows = Array.from({ length: ROWS }, (_, i) => i)
	const cols = Array.from({ length: COLS }, (_, i) => i)
	const legalKey = new Set(legal.map((d) => `${d.col},${d.row}`))
	const hintKey = new Set(hints.map((d) => `${d.col},${d.row}`))

	return (
		<div className="board-wrap">
			<div className="board">
				{rows.map((dr) =>
					cols.map((dc) => {
						const col = flip ? COLS - 1 - dc : dc
						const row = flip ? ROWS - 1 - dr : dr
						const kind = terrainKind(col, row)
						const piece = pieceAt(state.pieces, col, row)
						const isSel = selected != null && selected.col === col && selected.row === row
						const isLegal = legalKey.has(`${col},${row}`)
						const cls = ["cell", kind, isSel ? "selected" : ""].join(" ").trim()
						return (
							<div
								key={`${col}-${row}`}
								className={cls}
								onClick={() => onCell(col, row)}
								role="button"
								aria-label={`cell ${col},${row}`}
							>
								{piece ? (
									<span
										className={`disc ${piece.owner === 1 ? "p1" : "p2"}${
											hintKey.has(`${col},${row}`) ? " hint" : ""
										}`}
									>
										<span className="glyph">{EMOJI_OF[piece.animal]}</span>
									</span>
								) : kind === "den" ? (
									<span className="glyph">{"\u2302"}</span>
								) : kind === "trap" ? (
									<span className="glyph">{"\u2716"}</span>
								) : null}
								{isLegal && !piece ? <span className="dot" /> : null}
								{isLegal && piece ? <span className="ring" /> : null}
							</div>
						)
					}),
				)}
			</div>
		</div>
	)
}
