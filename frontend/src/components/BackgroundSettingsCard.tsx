import { useEffect, useState } from "react"

import { useI18n } from "@/i18n"
import {
	api,
	type ShapeGridDirection,
	type ShapeGridSettings,
	type ShapeGridShape,
} from "@/lib/api"
import { showNotification } from "@/components/sync-notification"
import { useSystemBackground } from "@/components/SystemBackground"
import { Button } from "@/components/ui/button"
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card"
import {
	Field,
	FieldContent,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const SHAPES: ShapeGridShape[] = ["square", "hexagon", "circle", "triangle"]
const DIRECTIONS: ShapeGridDirection[] = ["diagonal", "up", "right", "down", "left"]
const SHAPE_LABELS: Record<ShapeGridShape, string> = {
	square: "backgroundShapeSquare",
	hexagon: "backgroundShapeHexagon",
	circle: "backgroundShapeCircle",
	triangle: "backgroundShapeTriangle",
}
const DIRECTION_LABELS: Record<ShapeGridDirection, string> = {
	diagonal: "backgroundDirectionDiagonal",
	up: "backgroundDirectionUp",
	right: "backgroundDirectionRight",
	down: "backgroundDirectionDown",
	left: "backgroundDirectionLeft",
}

export default function BackgroundSettingsCard() {
	const { t } = useI18n()
	const { background, setBackground } = useSystemBackground()
	const [form, setForm] = useState<ShapeGridSettings>(background)
	const [busy, setBusy] = useState(false)

	useEffect(() => setForm(background), [background])

	const save = async () => {
		setBusy(true)
		try {
			const result = await api.adminSetShapeGridBackground(form)
			setBackground(result.background)
			showNotification("success", t("feedbackSaved"))
		} catch (reason) {
			showNotification("error", (reason as Error).message)
		} finally {
			setBusy(false)
		}
	}

	return (
		<>
			<Card>
				<CardHeader>
					<CardTitle>{t("backgroundSettings")}</CardTitle>
					<CardDescription>{t("backgroundSettingsDesc")}</CardDescription>
				</CardHeader>
				<CardContent>
					<FieldGroup>
						<Field orientation="horizontal">
							<FieldContent>
								<FieldLabel htmlFor="shape-grid-enabled">{t("backgroundEnabled")}</FieldLabel>
								<FieldDescription>{t("backgroundEnabledDesc")}</FieldDescription>
							</FieldContent>
							<Switch
								id="shape-grid-enabled"
								checked={form.enabled}
								onCheckedChange={(enabled) => setForm({ ...form, enabled })}
							/>
						</Field>

						<Field data-disabled={!form.enabled || undefined}>
							<FieldLabel>{t("backgroundShape")}</FieldLabel>
							<ToggleGroup
								type="single"
								variant="outline"
								spacing={2}
								value={form.shape}
								disabled={!form.enabled}
								className="flex-wrap"
								aria-label={t("backgroundShape")}
								onValueChange={(shape) =>
									shape && setForm({ ...form, shape: shape as ShapeGridShape })
								}
							>
								{SHAPES.map((shape) => (
									<ToggleGroupItem key={shape} value={shape}>
										{t(SHAPE_LABELS[shape])}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
						</Field>

						<Field data-disabled={!form.enabled || undefined}>
							<FieldLabel>{t("backgroundDirection")}</FieldLabel>
							<ToggleGroup
								type="single"
								variant="outline"
								spacing={2}
								value={form.direction}
								disabled={!form.enabled}
								className="flex-wrap"
								aria-label={t("backgroundDirection")}
								onValueChange={(direction) =>
									direction &&
									setForm({ ...form, direction: direction as ShapeGridDirection })
								}
							>
								{DIRECTIONS.map((direction) => (
									<ToggleGroupItem key={direction} value={direction}>
										{t(DIRECTION_LABELS[direction])}
									</ToggleGroupItem>
								))}
							</ToggleGroup>
						</Field>

						<Field data-disabled={!form.enabled || undefined}>
							<FieldLabel htmlFor="shape-grid-speed">{t("backgroundSpeed")}</FieldLabel>
							<Input
								id="shape-grid-speed"
								type="range"
								min="0.1"
								max="3"
								step="0.1"
								disabled={!form.enabled}
								value={form.speed}
								onChange={(event) =>
									setForm({ ...form, speed: Number(event.target.value) })
								}
							/>
							<FieldDescription>{form.speed.toFixed(1)}×</FieldDescription>
						</Field>

						<Field data-disabled={!form.enabled || undefined}>
							<FieldLabel htmlFor="shape-grid-size">{t("backgroundGridSize")}</FieldLabel>
							<Input
								id="shape-grid-size"
								type="range"
								min="20"
								max="100"
								step="2"
								disabled={!form.enabled}
								value={form.square_size}
								onChange={(event) =>
									setForm({ ...form, square_size: Number(event.target.value) })
								}
							/>
							<FieldDescription>{form.square_size}px</FieldDescription>
						</Field>

						<div className="grid gap-7 sm:grid-cols-2">
							<Field data-disabled={!form.enabled || undefined}>
								<FieldLabel htmlFor="shape-grid-color">{t("backgroundLineColor")}</FieldLabel>
								<Input
									id="shape-grid-color"
									type="color"
									disabled={!form.enabled}
									value={form.border_color}
									className="h-10"
									onChange={(event) =>
										setForm({ ...form, border_color: event.target.value })
									}
								/>
							</Field>

							<Field data-disabled={!form.enabled || undefined}>
								<FieldLabel htmlFor="shape-grid-opacity">{t("backgroundOpacity")}</FieldLabel>
								<Input
									id="shape-grid-opacity"
									type="range"
									min="0.05"
									max="0.8"
									step="0.05"
									disabled={!form.enabled}
									value={form.opacity}
									onChange={(event) =>
										setForm({ ...form, opacity: Number(event.target.value) })
									}
								/>
								<FieldDescription>{Math.round(form.opacity * 100)}%</FieldDescription>
							</Field>
						</div>
					</FieldGroup>
				</CardContent>
				<CardFooter className="justify-end">
					<Button className="w-full sm:w-auto" disabled={busy} onClick={save}>
						{busy ? t("saving") : t("save")}
					</Button>
				</CardFooter>
			</Card>
		</>
	)
}
