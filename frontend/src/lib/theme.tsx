import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react"

export type Theme = "light" | "dark"

interface ThemeValue {
	theme: Theme
	setTheme: (t: Theme) => void
	toggle: () => void
}

const ThemeContext = createContext<ThemeValue | null>(null)
const STORAGE_KEY = "jungle.theme"

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeState] = useState<Theme>(() => {
		if (typeof localStorage !== "undefined") {
			const saved = localStorage.getItem(STORAGE_KEY) as Theme | null
			if (saved === "light" || saved === "dark") return saved
		}
		return "dark"
	})

	useEffect(() => {
		if (typeof document !== "undefined") {
			document.documentElement.classList.toggle("dark", theme === "dark")
		}
		if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, theme)
	}, [theme])

	const setTheme = useCallback((t: Theme) => setThemeState(t), [])
	const toggle = useCallback(() => setThemeState((t) => (t === "dark" ? "light" : "dark")), [])
	const value = useMemo<ThemeValue>(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle])

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeValue {
	const ctx = useContext(ThemeContext)
	if (!ctx) throw new Error("useTheme must be used within ThemeProvider")
	return ctx
}
