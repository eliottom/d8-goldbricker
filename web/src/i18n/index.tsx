import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react"
import { DICTS, detectLang, LANGS, type Lang } from "./translations"

interface I18nValue {
	lang: Lang
	setLang: (l: Lang) => void
	t: (key: string) => string
	langs: typeof LANGS
}

const I18nContext = createContext<I18nValue | null>(null)
const STORAGE_KEY = "jungle.lang"

export function I18nProvider({ children }: { children: ReactNode }) {
	const [lang, setLangState] = useState<Lang>(() => {
		if (typeof localStorage !== "undefined") {
			const saved = localStorage.getItem(STORAGE_KEY) as Lang | null
			if (saved && saved in DICTS) return saved
		}
		return detectLang()
	})

	const setLang = useCallback((l: Lang) => {
		setLangState(l)
		if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, l)
	}, [])

	useEffect(() => {
		if (typeof document !== "undefined") document.documentElement.lang = lang
	}, [lang])

	const t = useCallback(
		(key: string) => {
			const dict = DICTS[lang]
			return dict[key] ?? DICTS.en[key] ?? key
		},
		[lang],
	)

	const value = useMemo<I18nValue>(() => ({ lang, setLang, t, langs: LANGS }), [lang, setLang, t])
	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
	const ctx = useContext(I18nContext)
	if (!ctx) throw new Error("useI18n must be used within I18nProvider")
	return ctx
}

export type { Lang }
