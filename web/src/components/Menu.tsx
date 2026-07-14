import { useState } from "react"
import { useI18n } from "../i18n"
import type { Difficulty } from "@cell-wars/shared"

export type Mode = "local" | "ai" | "online"

export interface GameConfig {
	mode: Mode
	difficulty: Difficulty
	room: string
	name: string
}

interface MenuProps {
	onStart: (config: GameConfig) => void
}

export default function Menu({ onStart }: MenuProps) {
	const { t, lang, setLang, langs } = useI18n()
	const [mode, setMode] = useState<Mode>("local")
	const [difficulty, setDifficulty] = useState<Difficulty>("normal")
	const [room, setRoom] = useState("")
	const [name, setName] = useState("")

	const canStart = mode !== "online" || room.trim().length > 0

	return (
		<div className="card app">
			<h1 className="title">{"\u{1F42F} "}{t("title")}</h1>
			<p className="subtitle">{t("subtitle")}</p>

			<div className="field">
				<label>{t("chooseMode")}</label>
				<div className="row">
					<button
						className={`chip ${mode === "local" ? "active" : ""}`}
						onClick={() => setMode("local")}
					>
						{t("modeLocal")}
					</button>
					<button className={`chip ${mode === "ai" ? "active" : ""}`} onClick={() => setMode("ai")}>
						{t("modeAI")}
					</button>
					<button
						className={`chip ${mode === "online" ? "active" : ""}`}
						onClick={() => setMode("online")}
					>
						{t("modeOnline")}
					</button>
				</div>
			</div>

			{mode === "ai" && (
				<div className="field">
					<label>{t("difficulty")}</label>
					<div className="row">
						<button
							className={`chip ${difficulty === "easy" ? "active" : ""}`}
							onClick={() => setDifficulty("easy")}
						>
							{t("easy")}
						</button>
						<button
							className={`chip ${difficulty === "normal" ? "active" : ""}`}
							onClick={() => setDifficulty("normal")}
						>
							{t("normal")}
						</button>
					</div>
				</div>
			)}

			{mode === "online" && (
				<>
					<p className="subtitle">{t("enterRoom")}</p>
					<div className="field">
						<label>{t("roomCode")}</label>
						<input
							value={room}
							onChange={(e) => setRoom(e.target.value)}
							placeholder="jungle-123"
							className="grow"
						/>
					</div>
					<div className="field">
						<label>{t("yourName")}</label>
						<input value={name} onChange={(e) => setName(e.target.value)} placeholder="..." />
					</div>
				</>
			)}

			<div className="field">
				<label>{t("language")}</label>
				<div className="row">
					{langs.map((l) => (
						<button
							key={l.code}
							className={`chip ${lang === l.code ? "active" : ""}`}
							onClick={() => setLang(l.code)}
						>
							{l.label}
						</button>
					))}
				</div>
			</div>

			<button
				className="primary"
				disabled={!canStart}
				onClick={() =>
					onStart({ mode, difficulty, room: room.trim(), name: name.trim() || "Player" })
				}
			>
				{mode === "online" ? t("join") : t("start")}
			</button>
		</div>
	)
}
