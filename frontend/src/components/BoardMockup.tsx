import {
	COLS,
	EMOJI_OF,
	initialPieces,
	pieceAt,
	ROWS,
	terrainKind,
} from "@cell-wars/shared"

import { cn } from "@/lib/utils"

const terrainClasses = {
	land: "bg-muted",
	water: "bg-chart-2/25",
	trap: "bg-chart-4/25",
	den: "bg-chart-5/25",
}

const pieces = initialPieces()

/** Decorative, non-interactive board at its opening position. */
export default function BoardMockup({ className }: { className?: string }) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"grid grid-cols-7 gap-1 rounded-2xl border bg-card p-2 shadow-sm",
				className,
			)}
		>
			{Array.from({ length: ROWS }, (_, row) =>
				Array.from({ length: COLS }, (_, col) => {
					const terrain = terrainKind(col, row)
					const piece = pieceAt(pieces, col, row)
					return (
						<span
							key={`${col}-${row}`}
							className={cn(
								"relative flex aspect-square items-center justify-center rounded-sm text-[0.6rem] sm:text-xs md:text-sm",
								terrainClasses[terrain],
							)}
						>
							{piece ? (
								<span
									className={cn(
										"absolute inset-[12%] flex items-center justify-center rounded-full border-2",
										piece.owner === 1
											? "border-chart-2 bg-chart-2/20"
											: "border-destructive bg-destructive/15",
									)}
								>
									{EMOJI_OF[piece.animal]}
								</span>
							) : terrain === "den" ? (
								"⌂"
							) : terrain === "trap" ? (
								"✖"
							) : null}
						</span>
					)
				}),
			)}
		</div>
	)
}
