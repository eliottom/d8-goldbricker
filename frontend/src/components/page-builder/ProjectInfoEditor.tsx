import { useCallback, useEffect, useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"

import { showNotification } from "@/components/sync-notification"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
	Dialog,
	DialogBody,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import {
	api,
	type ProjectInfo,
	type ProjectInfoCategory,
	type ProjectInfoInput,
} from "@/lib/api"

const CATEGORIES: ProjectInfoCategory[] = [
	"frontend",
	"backend",
	"tech-stack",
	"system-architecture",
]
const CATEGORY_LABELS: Record<ProjectInfoCategory, string> = {
	frontend: "projectInfoFrontend",
	backend: "projectInfoBackend",
	"tech-stack": "projectInfoTechStack",
	"system-architecture": "projectInfoArchitecture",
}
const EMPTY: ProjectInfoInput = {
	category: "frontend",
	title: "",
	content: "",
	percentage: 80,
	sort_order: 0,
}

export default function ProjectInfoEditor() {
	const { t } = useI18n()
	const [items, setItems] = useState<ProjectInfo[]>([])
	const [loaded, setLoaded] = useState(false)
	const [open, setOpen] = useState(false)
	const [editing, setEditing] = useState<ProjectInfo | null>(null)
	const [form, setForm] = useState<ProjectInfoInput>(EMPTY)
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			setItems((await api.adminProjectInfo()).items)
		} catch (reason) {
			showNotification(
				"error",
				reason instanceof Error ? reason.message : t("authError"),
			)
		} finally {
			setLoaded(true)
		}
	}, [t])

	useEffect(() => {
		void load()
	}, [load])

	const openCreate = () => {
		setEditing(null)
		setForm(EMPTY)
		setOpen(true)
	}

	const openEdit = (item: ProjectInfo) => {
		setEditing(item)
		setForm({
			category: item.category,
			title: item.title,
			content: item.content,
			percentage: item.percentage,
			sort_order: item.sort_order,
		})
		setOpen(true)
	}

	const save = async () => {
		if (!form.title.trim() || !form.content.trim()) return
		setBusy(true)
		try {
			if (editing) {
				await api.adminProjectInfoUpdate(editing.id, form)
				showNotification("success", t("feedbackUpdated"))
			} else {
				await api.adminProjectInfoCreate(form)
				showNotification("success", t("feedbackCreated"))
			}
			setOpen(false)
			await load()
		} catch (reason) {
			showNotification(
				"error",
				reason instanceof Error ? reason.message : t("authError"),
			)
		} finally {
			setBusy(false)
		}
	}

	const remove = async (item: ProjectInfo) => {
		if (!window.confirm(t("projectInfoDeleteConfirm"))) return
		try {
			await api.adminProjectInfoDelete(item.id)
			showNotification("success", t("feedbackDeleted"))
			await load()
		} catch (reason) {
			showNotification(
				"error",
				reason instanceof Error ? reason.message : t("authError"),
			)
		}
	}

	return (
		<div className="mx-auto flex max-w-4xl flex-col gap-6">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<h2 className="text-2xl font-bold">{t("adminProjectInfo")}</h2>
					<p className="text-muted-foreground">{t("adminProjectInfoSubtitle")}</p>
				</div>
				<Button onClick={openCreate}>
					<Plus data-icon="inline-start" />
					{t("projectInfoNew")}
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{t("projectInfoTitle")}</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					{!loaded ? (
						<p role="status" className="text-sm text-muted-foreground">
							{t("loading")}
						</p>
					) : items.length === 0 ? (
						<p className="text-sm text-muted-foreground">{t("projectInfoEmpty")}</p>
					) : (
						items.map((item) => (
							<div
								key={item.id}
								className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
							>
								<div className="min-w-0">
									<div className="flex flex-wrap items-center gap-2">
										<span className="font-medium">{item.title}</span>
										<span className="text-sm text-muted-foreground">
											{t(CATEGORY_LABELS[item.category])}
										</span>
									</div>
									<p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
										{item.content}
									</p>
								</div>
								<div className="flex shrink-0 gap-2">
									<Button size="sm" variant="outline" onClick={() => openEdit(item)}>
										<Pencil data-icon="inline-start" />
										{t("edit")}
									</Button>
									<Button
										size="sm"
										variant="destructive"
										onClick={() => void remove(item)}
									>
										<Trash2 data-icon="inline-start" />
										{t("remove")}
									</Button>
								</div>
							</div>
						))
					)}
				</CardContent>
			</Card>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editing ? t("projectInfoEdit") : t("projectInfoNew")}
						</DialogTitle>
						<DialogDescription>{t("adminProjectInfoSubtitle")}</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<FieldGroup>
							<Field>
								<FieldLabel>{t("projectInfoCategory")}</FieldLabel>
								<ToggleGroup
									type="single"
									variant="outline"
									spacing={2}
									value={form.category}
									className="flex-wrap"
									onValueChange={(category) =>
										category &&
										setForm({
											...form,
											category: category as ProjectInfoCategory,
										})
									}
								>
									{CATEGORIES.map((category) => (
										<ToggleGroupItem key={category} value={category}>
											{t(CATEGORY_LABELS[category])}
										</ToggleGroupItem>
									))}
								</ToggleGroup>
							</Field>
							<Field>
								<FieldLabel htmlFor="project-info-title">
									{t("projectInfoFieldTitle")}
								</FieldLabel>
								<Input
									id="project-info-title"
									required
									value={form.title}
									onChange={(event) =>
										setForm({ ...form, title: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="project-info-content">
									{t("projectInfoFieldContent")}
								</FieldLabel>
								<Textarea
									id="project-info-content"
									required
									value={form.content}
									onChange={(event) =>
										setForm({ ...form, content: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="project-info-order">
									{t("developerOrder")}
								</FieldLabel>
								<Input
									id="project-info-order"
									type="number"
									value={String(form.sort_order ?? 0)}
									onChange={(event) =>
										setForm({
											...form,
											sort_order: Number(event.target.value) || 0,
										})
									}
								/>
							</Field>
						</FieldGroup>
					</DialogBody>
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							{t("cancel")}
						</Button>
						<Button
							disabled={
								busy || !form.title.trim() || !form.content.trim()
							}
							onClick={save}
						>
							{busy ? t("saving") : t("save")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	)
}
