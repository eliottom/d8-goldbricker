import { useCallback, useEffect, useState } from "react"
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react"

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
import { useI18n } from "@/i18n"
import { api, type Developer, type DeveloperInput } from "@/lib/api"

const EMPTY: DeveloperInput = {
	name: "",
	role: "",
	bio: "",
	url: "",
	sort_order: 0,
}

export default function CreditsEditor() {
	const { t } = useI18n()
	const [developers, setDevelopers] = useState<Developer[]>([])
	const [loaded, setLoaded] = useState(false)
	const [open, setOpen] = useState(false)
	const [editing, setEditing] = useState<Developer | null>(null)
	const [form, setForm] = useState<DeveloperInput>(EMPTY)
	const [busy, setBusy] = useState(false)

	const load = useCallback(async () => {
		try {
			const result = await api.adminDevelopers()
			setDevelopers(result.developers)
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

	const openEdit = (developer: Developer) => {
		setEditing(developer)
		setForm({
			name: developer.name,
			role: developer.role,
			bio: developer.bio,
			url: developer.url,
			sort_order: developer.sort_order,
		})
		setOpen(true)
	}

	const save = async () => {
		if (!form.name.trim() || !form.role.trim()) return
		setBusy(true)
		try {
			if (editing) {
				await api.adminDeveloperUpdate(editing.id, form)
				showNotification("success", t("feedbackUpdated"))
			} else {
				await api.adminDeveloperCreate(form)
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

	const remove = async (developer: Developer) => {
		if (!window.confirm(t("developerDeleteConfirm"))) return
		try {
			await api.adminDeveloperDelete(developer.id)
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
					<h2 className="text-2xl font-bold">{t("adminCredits")}</h2>
					<p className="text-muted-foreground">{t("adminCreditsSubtitle")}</p>
				</div>
				<Button onClick={openCreate}>
					<Plus data-icon="inline-start" />
					{t("developerNew")}
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{t("developers")}</CardTitle>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					{!loaded ? (
						<p role="status" className="text-sm text-muted-foreground">
							{t("loading")}
						</p>
					) : developers.length === 0 ? (
						<p className="text-sm text-muted-foreground">{t("developerEmpty")}</p>
					) : (
						developers.map((developer) => (
							<div
								key={developer.id}
								className="flex flex-col gap-4 rounded-lg border p-4 sm:flex-row sm:items-start sm:justify-between"
							>
								<div className="min-w-0">
									<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
										<span className="font-medium">{developer.name}</span>
										<span className="text-sm text-muted-foreground">{developer.role}</span>
									</div>
									{developer.bio ? (
										<p className="mt-2 text-sm leading-6 text-muted-foreground">
											{developer.bio}
										</p>
									) : null}
									{developer.url ? (
										<a
											href={developer.url}
											target="_blank"
											rel="noreferrer"
											className="mt-2 inline-flex items-center gap-1 text-sm underline underline-offset-4"
										>
											{t("developerVisit")}
											<ExternalLink className="size-3.5" aria-hidden="true" />
										</a>
									) : null}
								</div>
								<div className="flex shrink-0 gap-2">
									<Button size="sm" variant="outline" onClick={() => openEdit(developer)}>
										<Pencil data-icon="inline-start" />
										{t("edit")}
									</Button>
									<Button
										size="sm"
										variant="destructive"
										onClick={() => void remove(developer)}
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
						<DialogTitle>{editing ? t("developerEdit") : t("developerNew")}</DialogTitle>
						<DialogDescription>{t("adminCreditsSubtitle")}</DialogDescription>
					</DialogHeader>
					<DialogBody>
						<FieldGroup>
							<Field>
								<FieldLabel htmlFor="developer-name">{t("developerName")}</FieldLabel>
								<Input
									id="developer-name"
									required
									value={form.name}
									onChange={(event) => setForm({ ...form, name: event.target.value })}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="developer-role">{t("developerRole")}</FieldLabel>
								<Input
									id="developer-role"
									required
									value={form.role}
									onChange={(event) => setForm({ ...form, role: event.target.value })}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="developer-bio">{t("developerBio")}</FieldLabel>
								<Textarea
									id="developer-bio"
									value={form.bio}
									onChange={(event) => setForm({ ...form, bio: event.target.value })}
								/>
							</Field>
							<div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
								<Field>
									<FieldLabel htmlFor="developer-url">{t("developerUrl")}</FieldLabel>
									<Input
										id="developer-url"
										type="url"
										placeholder="https://"
										value={form.url}
										onChange={(event) => setForm({ ...form, url: event.target.value })}
									/>
								</Field>
								<Field>
									<FieldLabel htmlFor="developer-order">{t("developerOrder")}</FieldLabel>
									<Input
										id="developer-order"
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
							</div>
						</FieldGroup>
					</DialogBody>
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							{t("cancel")}
						</Button>
						<Button
							disabled={busy || !form.name.trim() || !form.role.trim()}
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
