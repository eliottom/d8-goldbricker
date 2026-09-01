import { useEffect } from "react"
import type { Player } from "@cell-wars/shared"
import { ArrowLeft, RotateCcw } from "lucide-react"
import { useReducedMotion } from "motion/react"

import SpecularButton from "@/components/SpecularButton"
import { showNotification } from "@/components/sync-notification"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import { useI18n } from "@/i18n"

interface HudProps {
	statusText: string
	statusTone: "mine" | "theirs" | "p1" | "p2" | "none"
	activePlayer: Player
	winnerText: string | null
	moveCount: number
	hintText: string | null
	onRematch: () => void
	onBack: () => void
	canRematch: boolean
}

export default function Hud({
	statusText,
	statusTone,
	activePlayer,
	winnerText,
	moveCount,
	hintText,
	onRematch,
	onBack,
	canRematch,
}: HudProps) {
	const { t } = useI18n()
	const prefersReducedMotion = useReducedMotion()
	const isMyTurn = statusTone === "mine" || statusTone === "p1" || statusTone === "p2"
	const activeColor = activePlayer === 1 ? "#4c9dff" : "#ff6b5e"

	useEffect(() => {
		if (hintText) showNotification("info", hintText)
	}, [hintText])

	return (
		<Card className="w-full gap-3 py-3 sm:gap-4 sm:py-4 lg:gap-6 lg:py-6">
			<CardHeader className="px-3 sm:px-4 lg:px-6">
				<div className="w-full" aria-live="polite">
					{winnerText || statusTone === "none" ? (
						<Badge variant={winnerText ? "success" : "secondary"} className="w-full py-2 text-sm">
							{winnerText ?? statusText}
						</Badge>
					) : (
						<SpecularButton
							disabled
							size="sm"
							radius={6}
							tint={activeColor}
							tintOpacity={1}
							textColor="#0a0a0a"
							lineColor="#ffffff"
							baseColor="#0a0a0a"
							followMouse={false}
							autoAnimate={isMyTurn && !prefersReducedMotion}
							className="w-full"
						>
							{statusText}
						</SpecularButton>
					)}
				</div>
			</CardHeader>
			<CardContent className="px-3 sm:px-4 lg:px-6">
				<Badge variant="outline" className="w-fit">
					{t("moves")}: {moveCount}
				</Badge>
			</CardContent>
			<CardFooter className="px-3 sm:px-4 lg:px-6">
				<div className="grid w-full grid-cols-2 gap-2 md:grid-cols-1">
					<Button className="min-h-11 w-full" onClick={onRematch} disabled={!canRematch}>
						<RotateCcw data-icon="inline-start" />
						{t("rematch")}
					</Button>
					<Button className="min-h-11 w-full" variant="outline" onClick={onBack}>
						<ArrowLeft data-icon="inline-start" />
						{t("back")}
					</Button>
				</div>
			</CardFooter>
		</Card>
	)
}
