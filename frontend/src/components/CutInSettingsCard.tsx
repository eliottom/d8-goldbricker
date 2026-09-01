import { useCallback, useEffect, useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useI18n } from "@/i18n"
import {
	api,
	type CutInEventType,
	type CutInText,
	type CutInTextInput,
	type GameEffects,
} from "@/lib/api"
import { showNotification } from "@/components/sync-notification"
import { Badge } from "@/components/ui/badge"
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
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import {
	Field,
	FieldDescription,
	FieldGroup,
	FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const EMPTY: CutInTextInput = { event_type: "capture", text: "" }
const TYPES: CutInEventType[] = ["capture", "giant-slayer", "ambush"]

export default function CutInSettingsCard() {
	const { t } = useI18n()
	const [effects, setEffects] = useState<GameEffects | null>(null)
	const [duration, setDuration] = useState("1")
	const [editing, setEditing] = useState<CutInText | null>(null)
	const [form, setForm] = useState<CutInTextInput>(EMPTY)
	const [open, setOpen] = useState(false)
	const [busy, setBusy] = useState(false)

	const load = useCallback(() => {
		api
			.gameEffects()
			.then((result) => {
				setEffects(result)
				setDuration(String(result.cut_in_duration_seconds))
			})
			.catch((reason: Error) =>
				showNotification("error", reason.message),
			)
	}, [])

	useEffect(load, [load])

	const typeLabel = (type: CutInEventType) =>
		t(
			type === "giant-slayer"
				? "cutInTypeGiantSlayer"
				: type === "ambush"
					? "cutInTypeAmbush"
					: "cutInTypeCapture",
		)

	const saveDuration = async () => {
		const seconds = Number(duration)
		if (!Number.isFinite(seconds) || seconds < 0.3 || seconds > 5) return
		setBusy(true)
		try {
			const result = await api.adminSetCutInDuration(seconds)
			setEffects(result)
			setDuration(String(result.cut_in_duration_seconds))
			showNotification("success", t("feedbackSaved"))
		} catch (reason) {
			showNotification("error", (reason as Error).message)
		} finally {
			setBusy(false)
		}
	}

	const openCreate = () => {
		setEditing(null)
		setForm(EMPTY)
		setOpen(true)
	}

	const openEdit = (item: CutInText) => {
		setEditing(item)
		setForm({ event_type: item.event_type, text: item.text })
		setOpen(true)
	}

	const saveText = async () => {
		if (!form.text.trim()) return
		setBusy(true)
		try {
			if (editing) {
				await api.adminCutInTextUpdate(editing.id, form)
				showNotification("success", t("feedbackUpdated"))
			} else {
				await api.adminCutInTextCreate(form)
				showNotification("success", t("feedbackCreated"))
			}
			setOpen(false)
			load()
		} catch (reason) {
			showNotification("error", (reason as Error).message)
		} finally {
			setBusy(false)
		}
	}

	const remove = async (item: CutInText) => {
		if (!window.confirm(t("cutInDeleteConfirm"))) return
		try {
			await api.adminCutInTextDelete(item.id)
			showNotification("success", t("feedbackDeleted"))
			load()
		} catch (reason) {
			showNotification("error", (reason as Error).message)
		}
	}

	const durationInvalid =
		duration === "" || Number(duration) < 0.3 || Number(duration) > 5

	return (
		<>
			<Card>
				<CardHeader>
					<CardTitle>{t("cutInSettings")}</CardTitle>
					<CardDescription>{t("cutInSettingsDesc")}</CardDescription>
				</CardHeader>
				<CardContent>
					<FieldGroup>
						<Field data-invalid={durationInvalid || undefined}>
							<FieldLabel htmlFor="cut-in-duration">{t("cutInDuration")}</FieldLabel>
							<Input
								id="cut-in-duration"
								type="number"
								min="0.3"
								max="5"
								step="0.1"
								value={duration}
								aria-invalid={durationInvalid}
								onChange={(event) => setDuration(event.target.value)}
							/>
							<FieldDescription>{t("cutInDurationDesc")}</FieldDescription>
						</Field>
					</FieldGroup>
				</CardContent>
				<CardFooter className="justify-end">
					<Button disabled={busy || durationInvalid} onClick={saveDuration}>
						{busy ? t("saving") : t("save")}
					</Button>
				</CardFooter>
			</Card>

			<Card>
				<CardHeader className="flex-row items-start justify-between">
					<div className="flex flex-col gap-1.5">
						<CardTitle>{t("cutInTexts")}</CardTitle>
						<CardDescription>{t("cutInTextsDesc")}</CardDescription>
					</div>
					<Button onClick={openCreate}>
						<Plus data-icon="inline-start" />
						{t("cutInNewText")}
					</Button>
				</CardHeader>
				<CardContent>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>{t("cutInEventType")}</TableHead>
								<TableHead>{t("cutInText")}</TableHead>
								<TableHead className="text-right">{t("actions")}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{!effects ? (
								<TableRow>
									<TableCell>{t("loading")}</TableCell>
									<TableCell />
									<TableCell />
								</TableRow>
							) : effects.cut_in_texts.length === 0 ? (
								<TableRow>
									<TableCell>{t("cutInNoTexts")}</TableCell>
									<TableCell />
									<TableCell />
								</TableRow>
							) : (
								effects.cut_in_texts.map((item) => (
									<TableRow key={item.id}>
										<TableCell>
											<Badge variant="secondary">{typeLabel(item.event_type)}</Badge>
										</TableCell>
										<TableCell className="font-medium">{item.text}</TableCell>
										<TableCell>
											<div className="flex justify-end gap-1">
												<Button
													size="icon"
													variant="ghost"
													aria-label={t("edit")}
													onClick={() => openEdit(item)}
												>
													<Pencil />
												</Button>
												<Button
													size="icon"
													variant="ghost"
													aria-label={t("remove")}
													onClick={() => remove(item)}
												>
													<Trash2 />
												</Button>
											</div>
										</TableCell>
									</TableRow>
								))
							)}
						</TableBody>
					</Table>
				</CardContent>
			</Card>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>{editing ? t("cutInEditText") : t("cutInNewText")}</DialogTitle>
						<DialogDescription>{t("cutInTextsDesc")}</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<FieldGroup>
							<Field>
								<FieldLabel>{t("cutInEventType")}</FieldLabel>
								<ToggleGroup
									type="single"
									variant="outline"
									value={form.event_type}
									onValueChange={(value) =>
										value &&
										setForm({ ...form, event_type: value as CutInEventType })
									}
								>
									{TYPES.map((type) => (
										<ToggleGroupItem key={type} value={type}>
											{typeLabel(type)}
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</Field>
							<Field>
								<FieldLabel htmlFor="cut-in-text">{t("cutInText")}</FieldLabel>
								<Input
									id="cut-in-text"
									maxLength={40}
									value={form.text}
									onChange={(event) => setForm({ ...form, text: event.target.value })}
								/>
							</Field>
						</FieldGroup>
					</DialogBody>
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							{t("cancel")}
						</Button>
						<Button disabled={busy || !form.text.trim()} onClick={saveText}>
							{busy ? t("saving") : t("save")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</>
	)
}
