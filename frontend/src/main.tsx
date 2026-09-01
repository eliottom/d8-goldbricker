import React from "react"
import ReactDOM from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import App from "./App"
import { AuthProvider } from "./lib/auth"
import { ThemeProvider } from "./lib/theme"
import { I18nProvider } from "./i18n"
import { SystemBackgroundProvider } from "./components/SystemBackground"
import { SiteSettingsProvider } from "./components/SiteSettings"
import { configureSyncNotification } from "./components/sync-notification"
import "./theme.css"

configureSyncNotification({
	source: async () => ({
		phase: "idle",
		runId: null,
		progress: 0,
		message: null,
		resource: null,
		itemsCount: 0,
	}),
})

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
	<React.StrictMode>
		<BrowserRouter>
			<ThemeProvider>
				<AuthProvider>
					<I18nProvider>
						<SiteSettingsProvider>
							<SystemBackgroundProvider>
								<App />
							</SystemBackgroundProvider>
						</SiteSettingsProvider>
					</I18nProvider>
				</AuthProvider>
			</ThemeProvider>
		</BrowserRouter>
	</React.StrictMode>,
)
