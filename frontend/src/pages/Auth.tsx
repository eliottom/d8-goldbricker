import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "@/lib/auth"
import { useI18n } from "@/i18n"
import { ApiError } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import BlurText from "@/components/reactbits/BlurText"

type Tab = "login" | "register"

export default function Auth() {
	const { login, register, loginWithGoogle } = useAuth()
	const { t } = useI18n()
	const navigate = useNavigate()
	const [tab, setTab] = useState<Tab>("login")
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [displayName, setDisplayName] = useState("")
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	const submit = async (e: React.FormEvent) => {
		e.preventDefault()
		setError(null)
		setBusy(true)
		try {
			if (tab === "login") await login(email, password)
			else await register(email, password, displayName)
			navigate("/dashboard")
		} catch (err) {
			setError(err instanceof ApiError ? err.message : t("authError"))
		} finally {
			setBusy(false)
		}
	}

	// Google Identity Services renders a button that returns a credential (JWT).
	// Wired here for completeness; requires VITE_GOOGLE_CLIENT_ID + backend config.
	const onGoogleDemo = async () => {
		setError(t("googleUnavailable"))
		void loginWithGoogle
	}

	return (
		<div className="mx-auto flex max-w-md flex-col items-center px-4 py-16">
			<h1 className="mb-8 text-3xl font-bold">
				<BlurText text={tab === "login" ? t("authWelcome") : t("authJoin")} />
			</h1>
			<Card className="w-full">
				<CardHeader>
					<div className="flex gap-2">
						<Button
							type="button"
							variant={tab === "login" ? "default" : "ghost"}
							size="sm"
							onClick={() => setTab("login")}
						>
							{t("tabSignIn")}
						</Button>
						<Button
							type="button"
							variant={tab === "register" ? "default" : "ghost"}
							size="sm"
							onClick={() => setTab("register")}
						>
							{t("tabRegister")}
						</Button>
					</div>
					<CardDescription className="mt-2">
						{tab === "login" ? t("authWelcomeDesc") : t("authJoinDesc")}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<form onSubmit={submit} className="flex flex-col gap-3">
						{tab === "register" ? (
							<Input
								placeholder={t("displayName")}
								value={displayName}
								onChange={(e) => setDisplayName(e.target.value)}
								required
							/>
						) : null}
						<Input
							type="email"
							placeholder={t("email")}
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							required
						/>
						<Input
							type="password"
							placeholder={t("password")}
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							required
						/>
						{error ? <p className="text-sm text-destructive">{error}</p> : null}
						<Button type="submit" disabled={busy}>
							{busy ? t("loading") : tab === "login" ? t("signInCta") : t("registerCta")}
						</Button>
					</form>
					<div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
						<span className="h-px flex-1 bg-border" /> {t("orContinue")}{" "}
						<span className="h-px flex-1 bg-border" />
					</div>
					<Button type="button" variant="outline" className="w-full" onClick={onGoogleDemo}>
						{t("continueWithGoogle")}
					</Button>
				</CardContent>
			</Card>
		</div>
	)
}
