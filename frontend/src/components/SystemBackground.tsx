import {
	createContext,
	useContext,
	useEffect,
	useRef,
	useState,
	type ReactNode,
} from "react"

import ShapeGrid from "@/components/ShapeGrid"
import {
	api,
	DEFAULT_SHAPE_GRID_SETTINGS,
	type ShapeGridSettings,
} from "@/lib/api"

interface SystemBackgroundValue {
	background: ShapeGridSettings
	ready: boolean
	setBackground: (settings: ShapeGridSettings) => void
}

const SystemBackgroundContext = createContext<SystemBackgroundValue | null>(null)

export function SystemBackgroundProvider({ children }: { children: ReactNode }) {
	const [background, setBackground] = useState(DEFAULT_SHAPE_GRID_SETTINGS)
	const [ready, setReady] = useState(false)

	useEffect(() => {
		api
			.gameEffects()
			.then((result) => setBackground(result.background ?? DEFAULT_SHAPE_GRID_SETTINGS))
			.catch(() => undefined)
			.finally(() => setReady(true))
	}, [])

	return (
		<SystemBackgroundContext.Provider value={{ background, ready, setBackground }}>
			{children}
		</SystemBackgroundContext.Provider>
	)
}

export function useSystemBackground() {
	const value = useContext(SystemBackgroundContext)
	if (!value) {
		throw new Error("useSystemBackground must be used within SystemBackgroundProvider")
	}
	return value
}

export function SystemBackground() {
	const { background, ready } = useSystemBackground()
	const [isScrolling, setIsScrolling] = useState(false)
	const lastScrollY = useRef(0)

	useEffect(() => {
		lastScrollY.current = window.scrollY
		let stopTimer: number | undefined

		const handleScroll = () => {
			const scrollY = window.scrollY
			const scrolling = scrollY !== lastScrollY.current
			lastScrollY.current = scrollY
			window.clearTimeout(stopTimer)
			setIsScrolling(scrolling)

			if (scrolling) {
				stopTimer = window.setTimeout(() => setIsScrolling(false), 160)
			}
		}

		window.addEventListener("scroll", handleScroll, { passive: true })
		return () => {
			window.removeEventListener("scroll", handleScroll)
			window.clearTimeout(stopTimer)
		}
	}, [])

	const reduceMotion =
		typeof window !== "undefined" &&
		window.matchMedia("(prefers-reduced-motion: reduce)").matches

	if (!ready || !background.enabled) return null

	return (
		// ponytail: edge fade as a mask on the grid, not a fill over the page —
		// ShapeGrid used to paint a hardcoded near-black vignette that tinted every theme.
		<div
			aria-hidden="true"
			className="pointer-events-none fixed inset-0 z-0 overflow-hidden [mask-image:radial-gradient(120%_120%_at_50%_50%,black_30%,transparent_100%)]"
			style={{ opacity: background.opacity }}
		>
			<ShapeGrid
				animated={isScrolling && !reduceMotion}
				shape={background.shape}
				direction={background.direction}
				speed={background.speed}
				squareSize={background.square_size}
				borderColor={background.border_color}
			/>
		</div>
	)
}
