import { useState } from "react"
import { Bot, Globe2, Play, Users } from "lucide-react"

import type { Difficulty } from "@cell-wars/shared"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
	FieldLegend,
	FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"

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
	const { t } = useI18n()
	const [mode, setMode] = useState<Mode>("local")
	const [difficulty, setDifficulty] = useState<Difficulty>("normal")
	const [room, setRoom] = useState("")
	const [name, setName] = useState("")
	const canStart = mode !== "online" || room.trim().length > 0

	return (
		<Card className="w-full min-w-0 max-w-xl">
			<CardContent>
				<FieldGroup className="gap-6">
					<FieldSet>
						<FieldLegend variant="label">{t("chooseMode")}</FieldLegend>
						<ToggleGroup
							type="single"
							variant="outline"
							value={mode}
							onValueChange={(value) => value && setMode(value as Mode)}
							className="grid w-full grid-cols-3"
						>
							<ToggleGroupItem value="local" aria-label={t("modeLocal")} className="min-h-11">
								<Users />
								<span className="hidden sm:inline">{t("modeLocal")}</span>
							</ToggleGroupItem>
							<ToggleGroupItem value="ai" aria-label={t("modeAI")} className="min-h-11">
								<Bot />
								<span className="hidden sm:inline">{t("modeAI")}</span>
							</ToggleGroupItem>
							<ToggleGroupItem value="online" aria-label={t("modeOnline")} className="min-h-11">
								<Globe2 />
								<span className="hidden sm:inline">{t("modeOnline")}</span>
							</ToggleGroupItem>
						</ToggleGroup>
					</FieldSet>

					{mode === "ai" ? (
						<FieldSet>
							<FieldLegend variant="label">{t("difficulty")}</FieldLegend>
							<ToggleGroup
								type="single"
								variant="outline"
								value={difficulty}
								onValueChange={(value) => value && setDifficulty(value as Difficulty)}
								className="w-full"
							>
								<ToggleGroupItem value="easy" className="min-h-11 flex-1">{t("easy")}</ToggleGroupItem>
								<ToggleGroupItem value="normal" className="min-h-11 flex-1">{t("normal")}</ToggleGroupItem>
							</ToggleGroup>
						</FieldSet>
					) : null}

					{mode === "online" ? (
						<FieldGroup className="gap-4">
							<Field>
								<FieldLabel htmlFor="room-code">{t("roomCode")}</FieldLabel>
								<Input
									id="room-code"
									value={room}
									onChange={(event) => setRoom(event.target.value)}
									placeholder="jungle-123"
									autoComplete="off"
									aria-invalid={!canStart}
								/>
								<FieldDescription>{t("enterRoom")}</FieldDescription>
							</Field>
							<Field>
								<FieldLabel htmlFor="player-name">{t("yourName")}</FieldLabel>
								<Input
									id="player-name"
									value={name}
									onChange={(event) => setName(event.target.value)}
									placeholder="Player"
									autoComplete="nickname"
								/>
							</Field>
						</FieldGroup>
					) : null}

				</FieldGroup>
			</CardContent>

			<CardFooter>
				<Button
					className="min-h-11 w-full"
					disabled={!canStart}
					onClick={() => onStart({ mode, difficulty, room: room.trim(), name: name.trim() || "Player" })}
				>
					<Play data-icon="inline-start" />
					{mode === "online" ? t("join") : t("start")}
				</Button>
			</CardFooter>
		</Card>
	)
}
