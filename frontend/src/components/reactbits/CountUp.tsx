import { useEffect, useRef, useState } from "react"

/**
 * React Bits — CountUp
 * Animates a number from 0 to `end` with an ease-out curve on mount.
 */
export default function CountUp({
	end,
	duration = 1200,
	prefix = "",
	suffix = "",
	className,
}: {
	end: number
	duration?: number
	prefix?: string
	suffix?: string
	className?: string
}) {
	const [value, setValue] = useState(0)
	const raf = useRef<number | null>(null)

	useEffect(() => {
		const start = performance.now()
		const tick = (now: number) => {
			const t = Math.min(1, (now - start) / duration)
			const eased = 1 - Math.pow(1 - t, 3) // easeOutCubic
			setValue(end * eased)
			if (t < 1) raf.current = requestAnimationFrame(tick)
		}
		raf.current = requestAnimationFrame(tick)
		return () => {
			if (raf.current) cancelAnimationFrame(raf.current)
		}
	}, [end, duration])

	const rounded = Number.isInteger(end) ? Math.round(value) : value.toFixed(1)
	return (
		<span className={className}>
			{prefix}
			{rounded}
			{suffix}
		</span>
	)
}
