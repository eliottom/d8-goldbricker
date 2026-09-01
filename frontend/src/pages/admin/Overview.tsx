import { useEffect, useState } from "react"
import { Coins, Crown, Gamepad2, Users } from "lucide-react"
import { useI18n } from "@/i18n"
import { api, type AdminOverview } from "@/lib/api"
import { Card, CardContent } from "@/components/ui/card"
import CountUp from "@/components/reactbits/CountUp"
import { formatPrice } from "@/lib/utils"

export default function Overview() {
	const { t } = useI18n()
	const [overview, setOverview] = useState<AdminOverview | null>(null)
	const [error, setError] = useState<string | null>(null)

	useEffect(() => {
		api
			.adminOverview()
			.then(setOverview)
			.catch((e) => setError(String(e?.message ?? e)))
	}, [])

	if (error) return <p className="py-20 text-center text-sm text-destructive">{error}</p>
	if (!overview) return <div className="py-20 text-center text-muted-foreground">{t("loading")}</div>

	const cards = [
		{ icon: Users, label: t("statTotalMembers"), value: overview.total_members },
		{ icon: Crown, label: t("statActiveVip"), value: overview.active_by_plan.vip ?? 0 },
		{ icon: Coins, label: t("statRevenue"), value: overview.revenue_cents, money: true },
		{ icon: Gamepad2, label: t("statGamesRecorded"), value: overview.games_recorded },
	]

	return (
		<div className="mx-auto flex max-w-5xl flex-col gap-6">
			<div>
				<h2 className="text-2xl font-bold">{t("adminTitle")}</h2>
				<p className="text-muted-foreground">{t("adminSubtitle")}</p>
			</div>
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				{cards.map((c) => (
					<Card key={c.label}>
						<CardContent className="flex flex-col gap-2 p-6">
							<c.icon className="h-5 w-5 text-primary" />
							<div className="text-3xl font-bold">
								{c.money ? formatPrice(c.value, "JPY") : <CountUp end={c.value} />}
							</div>
							<div className="text-sm text-muted-foreground">{c.label}</div>
						</CardContent>
					</Card>
				))}
			</div>
		</div>
	)
}
