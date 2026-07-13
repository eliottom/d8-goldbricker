import { createContext, useCallback, useContext, useEffect, useState } from "react"
import type { ReactNode } from "react"
import { translations, type Lang } from "./translations"

export const LANGS: Array<{ code: Lang; label: string }> = [
	{ code: "en", label: "English" },
	{ code: "zh-TW", label: "繁體中文" },
	{ code: "ja", label: "日本語" },
]

const STORAGE_KEY = "cw_lang"

function detectLang(): Lang {
	try {
		const saved = localStorage.getItem(STORAGE_KEY)
		if (saved && saved in translations) return saved as Lang
	} catch {
		// ignore storage access errors (e.g. private mode)
	}
	const n = (navigator.language || "en").toLowerCase()
	if (n.startsWith("zh")) return "zh-TW"
	if (n.startsWith("ja")) return "ja"
	return "en"
}

type Vars = Record<string, string | number>

interface I18nValue {
	lang: Lang
	setLang: (lang: Lang) => void
	t: (key: string, vars?: Vars) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
	const [lang, setLangState] = useState<Lang>(detectLang)

	useEffect(() => {
		document.documentElement.lang = lang
	}, [lang])

	const setLang = useCallback((next: Lang) => {
		try {
			localStorage.setItem(STORAGE_KEY, next)
		} catch {
			// ignore storage access errors
		}
		setLangState(next)
	}, [])

	const t = useCallback(
		(key: string, vars?: Vars) => {
			const dict = translations[lang] ?? translations.en
			let s = dict[key] ?? translations.en[key] ?? key
			if (vars) {
				s = s.replace(/\{(\w+)\}/g, (_m, k: string) =>
					vars[k] === undefined ? "" : String(vars[k]),
				)
			}
			return s
		},
		[lang],
	)

	const value: I18nValue = { lang, setLang, t }
	return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
	const ctx = useContext(I18nContext)
	if (!ctx) throw new Error("useI18n must be used within an I18nProvider")
	return ctx
}

export function LanguageSwitcher() {
	const { lang, setLang } = useI18n()
	return (
		<select
			aria-label="Language"
			value={lang}
			onChange={(e) => setLang(e.target.value as Lang)}
			className="rounded-lg border border-white/10 bg-[#1e232e] px-2.5 py-1.5 text-[13px] text-white/80 outline-none focus:border-[#4c9dff]"
		>
			{LANGS.map((l) => (
				<option key={l.code} value={l.code}>
					{l.label}
				</option>
			))}
		</select>
	)
}
