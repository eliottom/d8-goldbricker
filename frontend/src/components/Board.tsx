import {
	COLS,
	ROWS,
	EMOJI_OF,
	pieceAt,
	terrainKind,
	type GameState,
} from "@cell-wars/shared"
import { cn } from "@/lib/utils"
import {
	CapturedPieceBurst,
	type CaptureCutInEvent,
} from "./CaptureCutInOverlay"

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
	disabled: boolean
	captureEvent: CaptureCutInEvent | null
	onCell: (col: number, row: number) => void
}

const terrainClasses = {
	land: "bg-muted hover:bg-muted/80",
	water: "bg-chart-2/25 hover:bg-chart-2/35",
	trap: "bg-chart-4/25 hover:bg-chart-4/35",
	den: "bg-chart-5/25 hover:bg-chart-5/35",
}

export default function Board({
	state,
	selected,
	legal,
	hints,
	flip,
	disabled,
	captureEvent,
	onCell,
}: BoardProps) {
	const rows = Array.from({ length: ROWS }, (_, index) => index)
	const cols = Array.from({ length: COLS }, (_, index) => index)
	const legalKey = new Set(legal.map((destination) => `${destination.col},${destination.row}`))
	const hintKey = new Set(hints.map((destination) => `${destination.col},${destination.row}`))

	return (
		<div className="grid w-full max-w-[min(40rem,max(18rem,calc(77.778dvh-10.889rem)))] grid-cols-7 gap-1 rounded-lg border bg-card p-2 shadow-sm md:max-w-[min(40rem,max(18rem,calc(77.778dvh-5.444rem)))]" role="grid" aria-label="Jungle Clash board">
			{rows.map((displayRow) =>
				cols.map((displayCol) => {
					const col = flip ? COLS - 1 - displayCol : displayCol
					const row = flip ? ROWS - 1 - displayRow : displayRow
					const terrain = terrainKind(col, row)
					const piece = pieceAt(state.pieces, col, row)
					const isSelected = selected?.col === col && selected.row === row
					const isLegal = legalKey.has(`${col},${row}`)
					const isHint = hintKey.has(`${col},${row}`)
					const isCaptureCell =
						captureEvent?.position.col === col && captureEvent.position.row === row
					const isAttackerImpact = isCaptureCell && captureEvent?.attacker.id === piece?.id

					return (
						<button
							type="button"
							role="gridcell"
							key={`${col}-${row}`}
							disabled={disabled}
							onClick={() => onCell(col, row)}
							aria-label={`${piece ? EMOJI_OF[piece.animal] : terrain}, ${col + 1}, ${row + 1}`}
							aria-selected={isSelected}
							className={cn(
								"relative flex aspect-square min-w-0 touch-manipulation items-center justify-center rounded-sm text-lg outline-none transition-colors select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-default disabled:opacity-80 sm:text-2xl",
								terrainClasses[terrain],
								isSelected && "ring-2 ring-primary ring-inset",
							)}
						>
							{piece ? (
								<span
									className={cn(
										"absolute inset-[12%] flex items-center justify-center rounded-full border-2",
										piece.owner === 1
											? "border-chart-2 bg-chart-2/20"
											: "border-destructive bg-destructive/15",
										isHint && "animate-pulse ring-2 ring-success/70 motion-reduce:animate-none",
										isAttackerImpact && "capture-attacker-impact",
									)}
								>
									<span aria-hidden="true">{EMOJI_OF[piece.animal]}</span>
								</span>
							) : terrain === "den" ? (
								<span aria-hidden="true">{"\u2302"}</span>
							) : terrain === "trap" ? (
								<span aria-hidden="true">{"\u2716"}</span>
							) : null}
							{isLegal && !piece ? <span className="size-2 rounded-full bg-primary sm:size-3" aria-hidden="true" /> : null}
							{isLegal && piece ? <span className="absolute inset-1 rounded-full border-2 border-dashed border-primary" aria-hidden="true" /> : null}
							{isCaptureCell && captureEvent ? (
								<CapturedPieceBurst event={captureEvent} />
							) : null}
						</button>
					)
				}),
			)}
		</div>
	)
}
