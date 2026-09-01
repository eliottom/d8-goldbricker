import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { PawPrint } from "lucide-react"

import { useI18n } from "@/i18n"
import { ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth"
import { Button } from "@/components/ui/button"
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
	FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

// lucide ships no vendor marks and the reference block hotlinks its own CDN,
// so the two provider glyphs are inlined here.
function GoogleIcon() {
	return (
		<svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden="true">
			<path
				fill="#EA4335"
				d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
			/>
			<path
				fill="#4285F4"
				d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65Z"
			/>
			<path
				fill="#FBBC05"
				d="M10.53 28.59A14.5 14.5 0 0 1 9.77 24c0-1.6.28-3.14.76-4.59l-7.98-6.19A23.98 23.98 0 0 0 0 24c0 3.88.93 7.54 2.56 10.78l7.97-6.19Z"
			/>
			<path
				fill="#34A853"
				d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
			/>
		</svg>
	)
}

function GithubIcon() {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
			<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
		</svg>
	)
}

/** /admin/login — ports the shadcnspace "login-01" marketing block onto the admin auth flow. */
export default function AdminLogin() {
	const { adminLogin, loginWithGoogle } = useAuth()
	const { t } = useI18n()
	const navigate = useNavigate()
	const [email, setEmail] = useState("")
	const [password, setPassword] = useState("")
	const [error, setError] = useState<string | null>(null)
	const [busy, setBusy] = useState(false)

	const submit = async (e: React.FormEvent) => {
		e.preventDefault()
		setError(null)
		setBusy(true)
		try {
			await adminLogin(email, password)
			navigate("/admin")
		} catch (err) {
			setError(err instanceof ApiError ? err.message : t("authError"))
		} finally {
			setBusy(false)
		}
	}

	// Google Identity Services needs VITE_GOOGLE_CLIENT_ID + backend config; until
	// then the button reports why it cannot run.
	const onGoogle = () => {
		setError(t("googleUnavailable"))
		void loginWithGoogle
	}

	const deadControl =
		"font-medium text-card-foreground disabled:cursor-not-allowed disabled:opacity-50"

	return (
		<section className="theme-login01 relative flex min-h-dvh items-center justify-center bg-foreground dark:bg-background">
			<div className="pointer-events-none absolute inset-0 right-0 hidden overflow-hidden md:block">
				<div className="absolute left-full top-0 h-650 w-650 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10" />
				<div className="absolute left-full top-0 h-175 w-175 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground dark:bg-background" />
			</div>

			<div className="mx-auto w-full max-w-lg px-4 py-10 sm:px-0 md:py-20">
				<Card className="relative max-w-lg gap-6 overflow-hidden rounded-xl border-0 px-6 py-8 text-sm shadow-none ring-1 ring-foreground/10 sm:p-12">
					<CardHeader className="gap-6 p-0 text-center">
						<div className="mx-auto">
							<Link to="/" aria-label={t("brand")}>
								<span className="flex size-10 items-center justify-center rounded-full border bg-background shadow-xs">
									<PawPrint className="size-5" aria-hidden="true" />
								</span>
							</Link>
						</div>
						<div className="flex flex-col gap-1">
							<CardTitle className="text-2xl font-medium text-card-foreground">
								{t("adminLoginTitle")}
							</CardTitle>
							<CardDescription className="font-normal">
								{t("adminLoginDesc")}
							</CardDescription>
						</div>
					</CardHeader>

					<CardContent className="p-0">
						<form onSubmit={submit}>
							<FieldGroup className="gap-6">
								<Field className="grid gap-3 md:grid-cols-2 md:gap-6">
									<Button
										type="button"
										variant="outline"
										onClick={onGoogle}
										className="h-9 cursor-pointer gap-2 rounded-lg px-2.5 text-sm text-card-foreground shadow-xs hover:bg-muted hover:text-foreground active:translate-y-px dark:bg-background"
									>
										<GoogleIcon />
										{t("signInWithGoogle")}
									</Button>
									<Button
										type="button"
										variant="outline"
										disabled
										className="h-9 gap-2 rounded-lg px-2.5 text-sm text-card-foreground shadow-xs hover:bg-muted hover:text-foreground dark:bg-background"
									>
										<GithubIcon />
										{t("signInWithGithub")}
									</Button>
								</Field>

								<FieldSeparator className="bg-transparent text-sm text-muted-foreground *:data-[slot=field-separator-content]:bg-card">
									<span className="px-4">{t("orSignInWith")}</span>
								</FieldSeparator>

								<div className="flex flex-col gap-4">
									<Field className="gap-1.5">
										<FieldLabel
											htmlFor="email"
											className="text-sm font-normal text-muted-foreground"
										>
											{t("email")}*
										</FieldLabel>
										<Input
											id="email"
											type="email"
											autoComplete="email"
											placeholder={t("adminEmailPlaceholder")}
											value={email}
											onChange={(e) => setEmail(e.target.value)}
											required
											className="h-9 rounded-lg px-2.5 shadow-xs dark:bg-background"
										/>
									</Field>
									<Field className="gap-1.5">
										<FieldLabel
											htmlFor="password"
											className="text-sm font-normal text-muted-foreground"
										>
											{t("password")}*
										</FieldLabel>
										<Input
											id="password"
											type="password"
											autoComplete="current-password"
											placeholder={t("passwordPlaceholder")}
											value={password}
											onChange={(e) => setPassword(e.target.value)}
											required
											className="h-9 rounded-lg px-2.5 shadow-xs dark:bg-background"
										/>
									</Field>
								</div>

								<Field orientation="horizontal" className="justify-between gap-2">
									<div className="flex items-center gap-3">
										{/* The session token always persists in localStorage, so this is on and fixed. */}
										<Checkbox id="remember" defaultChecked disabled />
										<FieldLabel
											htmlFor="remember"
											className="text-sm font-normal text-primary"
										>
											{t("rememberDevice")}
										</FieldLabel>
									</div>
									<button
										type="button"
										disabled
										className={`text-end text-sm ${deadControl}`}
									>
										{t("forgotPassword")}
									</button>
								</Field>

								<Field className="gap-4">
									<FieldError>{error}</FieldError>
									<Button
										type="submit"
										disabled={busy}
										className="h-10 cursor-pointer rounded-lg hover:bg-primary/80 active:translate-y-px"
									>
										{busy ? t("loading") : t("signInCta")}
									</Button>
									<FieldDescription className="text-center text-sm font-normal text-muted-foreground">
										{t("noAccountPrompt")}{" "}
										<button type="button" disabled className={deadControl}>
											{t("createAccount")}
										</button>
									</FieldDescription>
								</Field>
							</FieldGroup>
						</form>
					</CardContent>
				</Card>
			</div>
		</section>
	)
}
