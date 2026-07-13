import type { CSSProperties } from "react"
import type { PlayerSlot } from "@cell-wars/shared"
import { useI18n } from "../i18n"

interface HudProps {
	slot: PlayerSlot | null
	round: number
	rounds: number
	live: { p1: number; p2: number }
	cum: { p1: number; p2: number }
	budgetLeft: number
	phase: string
	peerConnected: boolean
	canReady: boolean
	onReady: () => void
	onClear: () => void
	onQuit: () => void
}

export function Hud(props: HudProps) {
	const { t } = useI18n()
	const { slot, round, rounds, live, cum, budgetLeft, phase, peerConnected } = props
	return (
		<div className="flex flex-col gap-3.5">
			<div className="panel p-4">
				<h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-white/60">
					{t("hud.score", { round, rounds })}
				</h3>
				<ScoreRow color="#4c9dff" name={slot === 1 ? t("hud.youBlue") : t("side.blue")} cum={cum.p1} live={live.p1} />
				<div className="border-t border-white/10" />
				<ScoreRow color="#ff6b5e" name={slot === 2 ? t("hud.youRed") : t("side.red")} cum={cum.p2} live={live.p2} />
			</div>

			{phase === "place" && (
				<div className="panel p-4">
					<h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wider text-white/60">{t("hud.placeTitle")}</h3>
					<div className="flex items-baseline gap-1.5 mb-2.5">
						<b className="text-2xl tabular-nums">{budgetLeft}</b>
						<span className="text-[13px] text-white/60">{t("hud.budgetLeft")}</span>
					</div>
					<p className="text-[12.5px] text-white/60 mt-0 mb-3">{t("hud.placeHint")}</p>
					<div className="flex flex-col gap-2.5">
						<button
							disabled={!props.canReady}
							onClick={props.onReady}
							className="w-full rounded-xl bg-[#4c9dff] px-4 py-3 text-[15px] font-semibold text-[#08111f] transition hover:brightness-110 disabled:opacity-40"
						>
							{t("hud.ready")} ▶
						</button>
						<button
							onClick={props.onClear}
							className="w-full rounded-xl border border-white/10 bg-[#1e232e] px-4 py-3 text-[15px] font-semibold text-white transition hover:brightness-110"
						>
							{t("hud.clear")}
						</button>
					</div>
				</div>
			)}

			{phase === "evolve" && (
				<div className="panel p-4 text-center text-white/70">{t("hud.evolving")}</div>
			)}

			<div className="panel p-3 text-center text-[12.5px] text-white/50">
				{peerConnected ? t("hud.peerConnected") : t("hud.waitingPeer")}
			</div>

			<button
				onClick={props.onQuit}
				className="w-full rounded-xl border border-white/10 bg-[#1e232e] px-4 py-3 text-[15px] font-semibold text-white transition hover:brightness-110"
			>
				← {t("hud.leave")}
			</button>
		</div>
	)
}

function ScoreRow({ color, name, cum, live }: { color: string; name: string; cum: number; live: number }) {
	const { t } = useI18n()
	const dotStyle: CSSProperties = { background: color }
	return (
		<div className="flex items-center justify-between py-2.5">
			<div className="flex items-center gap-2.5 font-semibold">
				<span className="h-3.5 w-3.5 rounded-md" style={dotStyle} />
				{name}
			</div>
			<div className="text-right">
				<div className="text-xl font-bold tabular-nums">{cum}</div>
				<div className="text-[11px] text-white/60">{t("hud.onBoard", { n: live })}</div>
			</div>
		</div>
	)
}
