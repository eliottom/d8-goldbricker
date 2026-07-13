import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"

interface BoardProps {
	grid: Uint8Array
	width: number
	height: number
	interactive: boolean
	onCell?: (index: number) => void
}

const P1 = "#4c9dff"
const P2 = "#ff6b5e"

export function Board({ grid, width, height, interactive, onCell }: BoardProps) {
	const ref = useRef<HTMLCanvasElement>(null)

	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		const ctx = canvas.getContext("2d")!
		const W = canvas.width
		const cs = W / width
		ctx.fillStyle = "#0a0c10"
		ctx.fillRect(0, 0, W, W)
		ctx.strokeStyle = "rgba(255,255,255,.045)"
		ctx.lineWidth = 1
		for (let i = 0; i <= width; i++) {
			ctx.beginPath()
			ctx.moveTo(i * cs, 0)
			ctx.lineTo(i * cs, W)
			ctx.stroke()
			ctx.beginPath()
			ctx.moveTo(0, i * cs)
			ctx.lineTo(W, i * cs)
			ctx.stroke()
		}
		const r = Math.max(2, cs * 0.16)
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const v = grid[y * width + x]
				if (!v) continue
				ctx.fillStyle = v === 1 ? P1 : P2
				roundRect(ctx, x * cs + cs * 0.06, y * cs + cs * 0.06, cs * 0.88, cs * 0.88, r)
				ctx.fill()
			}
		}
	}, [grid, width, height])

	function handle(e: React.MouseEvent<HTMLCanvasElement>) {
		if (!interactive || !onCell) return
		const canvas = ref.current!
		const rect = canvas.getBoundingClientRect()
		const x = Math.floor(((e.clientX - rect.left) / rect.width) * width)
		const y = Math.floor(((e.clientY - rect.top) / rect.height) * height)
		if (x < 0 || y < 0 || x >= width || y >= height) return
		onCell(y * width + x)
	}

	const canvasStyle: CSSProperties = {
		imageRendering: "pixelated",
		cursor: interactive ? "crosshair" : "default",
	}

	return (
		<canvas
			ref={ref}
			width={600}
			height={600}
			onMouseDown={handle}
			className="w-full max-w-[600px] aspect-square rounded-xl border border-white/10 bg-[#0a0c10] touch-none"
			style={canvasStyle}
		/>
	)
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath()
	ctx.moveTo(x + r, y)
	ctx.arcTo(x + w, y, x + w, y + h, r)
	ctx.arcTo(x + w, y + h, x, y + h, r)
	ctx.arcTo(x, y + h, x, y, r)
	ctx.arcTo(x, y, x + w, y, r)
	ctx.closePath()
}
