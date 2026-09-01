import {
	createContext,
	useContext,
	useEffect,
	useState,
	type ReactNode,
} from "react"

import {
	api,
	DEFAULT_SITE_SETTINGS,
	type SiteSettings,
} from "@/lib/api"
import { useI18n } from "@/i18n"

interface SiteSettingsValue {
	settings: SiteSettings
	ready: boolean
	setSettings: (settings: SiteSettings) => void
}

const SiteSettingsContext = createContext<SiteSettingsValue | null>(null)

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
	const [settings, setSettings] = useState(DEFAULT_SITE_SETTINGS)
	const [ready, setReady] = useState(false)

	useEffect(() => {
		api
			.siteSettings()
			.then((result) => setSettings(result.settings))
			.catch(() => undefined)
			.finally(() => setReady(true))
	}, [])

	useEffect(() => {
		document.title = settings.webapp_title
	}, [settings.webapp_title])

	return (
		<SiteSettingsContext.Provider value={{ settings, ready, setSettings }}>
			{children}
		</SiteSettingsContext.Provider>
	)
}

export function useSiteSettings() {
	const value = useContext(SiteSettingsContext)
	if (!value) throw new Error("useSiteSettings must be used within SiteSettingsProvider")
	return value
}

export function useLandingText() {
	const { lang, t } = useI18n()
	const { settings } = useSiteSettings()
	return (key: string) => settings.landing_copy[lang]?.[key] ?? t(key)
}
