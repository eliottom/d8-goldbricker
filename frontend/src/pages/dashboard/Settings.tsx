import { useI18n } from "@/i18n"
import { useAuth } from "@/lib/auth"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { AppearanceCard } from "@/components/AppearanceCard"

export default function Settings() {
	const { t } = useI18n()
	const { user } = useAuth()

	return (
		<div className="mx-auto flex max-w-3xl flex-col gap-6">
			<div>
				<h2 className="text-2xl font-bold">{t("settingsTitle")}</h2>
				<p className="text-muted-foreground">{t("settingsSubtitle")}</p>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{t("accountInfo")}</CardTitle>
					<CardDescription>{user?.email ?? "\u2014"}</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3 text-sm">
					<div className="flex items-center justify-between">
						<span className="text-muted-foreground">{t("displayName")}</span>
						<span className="font-medium">{user?.display_name}</span>
					</div>
					<div className="flex items-center justify-between">
						<span className="text-muted-foreground">{t("email")}</span>
						<span className="font-medium">{user?.email ?? "\u2014"}</span>
					</div>
					<div className="flex items-center justify-between">
						<span className="text-muted-foreground">{t("roleLabel")}</span>
						<Badge variant={user?.role === "admin" ? "vip" : "secondary"}>
							{t(user?.role === "admin" ? "roleAdmin" : "roleMember")}
						</Badge>
					</div>
				</CardContent>
			</Card>

			<AppearanceCard />
		</div>
	)
}
