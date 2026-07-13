import { useMemo, useState } from "react"
import { Board } from "./components/Board"
import { Board3D } from "./components/Board3D"
import { Hud } from "./components/Hud"
import { Menu } from "./components/Menu"
import { useRoom } from "./net/useRoom"
import { LanguageSwitcher, useI18n } from "./i18n"

const WS_URL =
	(location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws"

type TFn = (key: string, vars?: Record<string, string | number>) => string

export default function App() {
	const { t } = useI18n()
	const { state, connect, send } = useRoom(WS_URL)
	const [inGame, setInGame] = useState(false)
	const [view, setView] = useState<"2d" | "3d">(() => {
		try {
			return localStorage.getItem("cw_view") === "3d" ? "3d" : "2d"
		} catch {
			return "2d"
		}
	})

	function changeView(v: "2d" | "3d") {
		setView(v)
		try {
			localStorage.setItem("cw_view", v)
		} catch {
			/* ignore */
		}
	}

	const budgetLeft = useMemo(() => {
		if (!state.slot) return state.settings.budget
		const mine = state.slot === 1 ? state.live.p1 : state.live.p2
		return Math.max(0, state.settings.budget - mine)
	}, [state.slot, state.live, state.settings.budget])

	const isPlacing = state.phase === "place"

	function join(room: string, name: string) {
		connect(room, name)
		setInGame(true)
	}

	return (
		<div className="min-h-full flex flex-col items-center px-4 pt-6 pb-12">
			<header className="w-full max-w-[980px] flex items-center gap-3.5 mb-5">
				<div className="h-11 w-11 rounded-xl grid place-items-center text-2xl bg-gradient-to-br from-[#4c9dff] to-[#ff6b5e] shadow-lg">
					🧬
				</div>
				<div className="flex-1">
					<h1 className="text-[22px] font-semibold m-0">{t("app.title")}</h1>
					<div className="text-[13px] text-white/60">{t("app.subtitle")}</div>
				</div>
				<LanguageSwitcher />
			</header>

			{!inGame ? (
				<Menu onJoin={join} />
			) : (
				<div className="w-full max-w-[980px] flex flex-col gap-4">
					{state.error && (
						<div className="rounded-xl border border-[#ff6b5e]/40 bg-[#ff6b5e]/10 px-4 py-3 text-sm text-[#ffb3ab]">
							⚠️ {t(state.error)}
						</div>
					)}
					{!state.connected && !state.error && (
						<div className="rounded-xl border border-white/10 bg-[#1e232e] px-4 py-3 text-sm text-white/60">
							⏳ {t("app.connecting")}
						</div>
					)}
					<div className="grid gap-4 md:grid-cols-[1fr_300px]">
						<div className="panel p-4 flex flex-col gap-3 items-center">
							<div className="self-stretch flex items-center justify-between gap-2.5">
								<div className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full bg-[#1e232e] border border-white/10">
									{phaseLabel(state.phase, t)}
								</div>
								<div className="inline-flex gap-0.5 rounded-[10px] border border-white/10 bg-[#1e232e] p-0.5" title="2D / 3D">
									{(["2d", "3d"] as const).map((v) => (
										<button
											key={v}
											onClick={() => changeView(v)}
											className={
												"rounded-lg px-3 py-1 text-[12.5px] font-semibold transition " +
												(view === v ? "bg-[#4c9dff] text-[#08111f]" : "text-white/60 hover:text-white")
											}
										>
											{v.toUpperCase()}
										</button>
									))}
								</div>
							</div>
							{view === "3d" ? (
								<Board3D
									grid={state.grid}
									width={state.settings.width}
									height={state.settings.height}
									interactive={isPlacing}
									onCell={(i) => send({ t: "place", cells: [i] })}
								/>
							) : (
								<Board
									grid={state.grid}
									width={state.settings.width}
									height={state.settings.height}
									interactive={isPlacing}
									onCell={(i) => send({ t: "place", cells: [i] })}
								/>
							)}
							{state.result && (
								<div className="self-stretch text-center text-sm text-white/70">
									{state.result.final
										? resultText(state.cum.p1, state.cum.p2, t)
										: t("result.roundEnd", {
												round: state.result.round,
												p1: state.result.roundScore.p1,
												p2: state.result.roundScore.p2,
										  })}
								</div>
							)}
						</div>

						<Hud
							slot={state.slot}
							round={state.round}
							rounds={state.settings.rounds}
							live={state.live}
							cum={state.cum}
							budgetLeft={budgetLeft}
							phase={state.phase}
							peerConnected={state.peerConnected}
							canReady={isPlacing && state.peerConnected}
							onReady={() => send({ t: "ready" })}
							onClear={() => send({ t: "clear" })}
							onQuit={() => location.reload()}
						/>
					</div>
				</div>
			)}
		</div>
	)
}

function phaseLabel(phase: string, t: TFn): string {
	switch (phase) {
		case "place":
			return t("phase.place")
		case "evolve":
			return t("phase.evolve")
		case "between":
			return t("phase.between")
		case "over":
			return t("phase.over")
		default:
			return t("phase.waiting")
	}
}

function resultText(p1: number, p2: number, t: TFn): string {
	if (p1 === p2) return t("result.tie", { p1, p2 })
	const winner = p1 > p2 ? t("side.blue") : t("side.red")
	return t("result.win", { winner, p1, p2 })
}
