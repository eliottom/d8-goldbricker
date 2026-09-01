import {
	closestCenter,
	DndContext,
	KeyboardSensor,
	PointerSensor,
	useSensor,
	useSensors,
	type DragEndEvent,
} from "@dnd-kit/core"
import {
	arrayMove,
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
	Blocks,
	Gamepad2,
	GripVertical,
	Network,
	PawPrint,
	Sparkles,
	Trash2,
	UsersRound,
	type LucideIcon,
} from "lucide-react"
import { useEffect, useState } from "react"

import { useSiteSettings } from "@/components/SiteSettings"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { showNotification } from "@/components/sync-notification"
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
	FieldLegend,
	FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useI18n } from "@/i18n"
import { LANGS, type Lang } from "@/i18n/translations"
import { api, type SiteSettings } from "@/lib/api"
import { cn } from "@/lib/utils"

const NAVIGATION_ICONS: Record<string, LucideIcon> = {
	hero: Sparkles,
	features: Blocks,
	pieces: PawPrint,
	"project-info": Network,
	play: Gamepad2,
	credits: UsersRound,
}

function NavigationItem({
	id,
	label,
	selected,
	busy,
	dragLabel,
	removeLabel,
	onSelect,
	onDelete,
}: {
	id: string
	label: string
	selected: boolean
	busy: boolean
	dragLabel: string
	removeLabel: string
	onSelect: () => void
	onDelete?: () => void
}) {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id, disabled: busy })
	const Icon = NAVIGATION_ICONS[id] ?? Blocks

	return (
		<div
			ref={setNodeRef}
			role="listitem"
			style={{
				transform: CSS.Transform.toString(transform),
				transition,
			}}
			className={cn(
				"group/item relative flex items-center gap-2.5 rounded-md border border-border px-4 py-3 text-sm transition-colors duration-100",
				selected && "bg-muted/50",
				isDragging && "relative z-10 opacity-70 shadow-lg",
			)}
		>
			<Button
				type="button"
				variant="ghost"
				className="h-auto min-w-0 flex-1 justify-start gap-3 p-0 hover:bg-transparent after:absolute after:inset-0 after:rounded-md"
				disabled={busy}
				aria-pressed={selected}
				onClick={onSelect}
			>
				<Icon aria-hidden="true" />
				<span className="truncate">{label}</span>
			</Button>
			{onDelete ? (
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className="relative size-8 text-destructive hover:text-destructive"
					disabled={busy}
					aria-label={`${removeLabel}: ${label}`}
					onClick={onDelete}
				>
					<Trash2 />
				</Button>
			) : null}
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="relative size-8 touch-none cursor-grab text-muted-foreground active:cursor-grabbing"
				disabled={busy}
				aria-label={`${dragLabel}: ${label}`}
				{...attributes}
				{...listeners}
			>
				<GripVertical />
			</Button>
		</div>
	)
}

export default function SiteSettingsCard({
	scope = "all",
	onDeleteNavigationItem,
}: {
	scope?: "all" | "header"
	onDeleteNavigationItem?: (id: string) => void
}) {
	const { t } = useI18n()
	const { settings, ready, setSettings } = useSiteSettings()
	const [form, setForm] = useState<SiteSettings>(settings)
	const [navigationLanguage, setNavigationLanguage] = useState<Lang>("en")
	const [selectedNavigationId, setSelectedNavigationId] = useState<string | null>(
		settings.header_navigation[0]?.id ?? null,
	)
	const [busy, setBusy] = useState(false)
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	)
	const showAppSettings = scope === "all"
	const showHeaderNavigation = scope === "header"
	const showHero = scope === "all"

	useEffect(() => {
		setForm(settings)
		setSelectedNavigationId((current) =>
			current &&
			settings.header_navigation.some((item) => item.id === current)
				? current
				: settings.header_navigation[0]?.id ?? null,
		)
	}, [settings])

	const updateNavigationItem = (
		index: number,
		update: Partial<SiteSettings["header_navigation"][number]>,
	) => {
		setForm((current) => ({
			...current,
			header_navigation: current.header_navigation.map((item, itemIndex) =>
				itemIndex === index ? { ...item, ...update } : item,
			),
		}))
	}

	const selectedNavigationIndex = form.header_navigation.findIndex(
		(item) => item.id === selectedNavigationId,
	)
	const selectedNavigationItem =
		form.header_navigation[selectedNavigationIndex]
	const selectedNavigationName =
		selectedNavigationItem?.labels[navigationLanguage] ||
		selectedNavigationItem?.id ||
		""

	const handleNavigationDragEnd = ({ active, over }: DragEndEvent) => {
		if (busy || !over || active.id === over.id) return
		setForm((current) => {
			const from = current.header_navigation.findIndex(
				(item) => item.id === active.id,
			)
			const to = current.header_navigation.findIndex(
				(item) => item.id === over.id,
			)
			if (from < 0 || to < 0) return current
			return {
				...current,
				header_navigation: arrayMove(current.header_navigation, from, to),
			}
		})
	}

	const save = async () => {
		setBusy(true)
		try {
			const result = await api.adminSetSiteSettings(form)
			setSettings(result.settings)
			showNotification("success", t("feedbackSaved"))
		} catch (reason) {
			showNotification("error", (reason as Error).message)
		} finally {
			setBusy(false)
		}
	}

	return (
		<Card>
			<CardHeader className={cn(scope === "header" && "sr-only")}>
				<CardTitle>
					{t(scope === "header" ? "headerNavigationSettings" : "siteSettings")}
				</CardTitle>
				<CardDescription>
					{t(scope === "header" ? "headerNavigationDesc" : "siteSettingsDesc")}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<FieldGroup>
					{showAppSettings ? (
						<>
							<Field>
								<FieldLabel htmlFor="webapp-title">{t("webappTitle")}</FieldLabel>
								<Input
									id="webapp-title"
									maxLength={80}
									value={form.webapp_title}
									onChange={(event) =>
										setForm({ ...form, webapp_title: event.target.value })
									}
								/>
							</Field>
							<Field>
								<FieldLabel htmlFor="header-title">{t("headerTitle")}</FieldLabel>
								<Input
									id="header-title"
									maxLength={80}
									value={form.header_title}
									onChange={(event) =>
										setForm({ ...form, header_title: event.target.value })
									}
								/>
							</Field>
						</>
					) : null}
					{showHeaderNavigation ? (
						<FieldSet className="flex flex-col gap-8">
							<FieldLegend className="sr-only">
								{t("headerNavigationSettings")}
							</FieldLegend>
							<AnimatedContent
								distance={16}
								duration={0.35}
								className="grid gap-8 lg:grid-cols-[minmax(14rem,0.8fr)_minmax(20rem,1.2fr)] lg:items-center"
							>
								<div className="flex flex-col items-start gap-6">
									<div className="flex flex-col gap-4">
										<h3 className="max-w-[8ch] text-4xl font-bold leading-[0.9] tracking-[-0.04em]">
											{t("headerNavigationSettings")}
										</h3>
										<FieldDescription className="max-w-sm leading-6">
											{t("headerNavigationDesc")}
										</FieldDescription>
									</div>
									<Field>
										<FieldLabel>{t("landingContentLanguage")}</FieldLabel>
										<ToggleGroup
											type="single"
											variant="outline"
											spacing={2}
											value={navigationLanguage}
											className="flex-wrap"
											disabled={busy}
											onValueChange={(value) =>
												value && setNavigationLanguage(value as Lang)
											}
										>
											{LANGS.map((language) => (
												<ToggleGroupItem
													key={language.code}
													value={language.code}
												>
													{language.label}
												</ToggleGroupItem>
											))}
										</ToggleGroup>
									</Field>
								</div>
								<div className="flex min-h-64 items-center justify-center py-4">
									{form.header_navigation.length ? (
										<DndContext
											sensors={sensors}
											collisionDetection={closestCenter}
											onDragEnd={handleNavigationDragEnd}
										>
											<SortableContext
												items={form.header_navigation.map((item) => item.id)}
												strategy={verticalListSortingStrategy}
											>
												<div
													role="list"
													className="flex w-full max-w-md flex-col gap-2"
												>
													{form.header_navigation.map((item) => (
														<NavigationItem
															key={item.id}
															id={item.id}
															label={
																item.labels[navigationLanguage] || item.id
															}
															selected={item.id === selectedNavigationId}
															busy={busy}
															dragLabel={t("landingLayoutDrag")}
															removeLabel={t("remove")}
															onSelect={() =>
																setSelectedNavigationId(item.id)
															}
															onDelete={
																onDeleteNavigationItem &&
																(() => onDeleteNavigationItem(item.id))
															}
														/>
													))}
												</div>
											</SortableContext>
										</DndContext>
									) : (
										<p className="text-sm text-muted-foreground">
											{t("none")}
										</p>
									)}
								</div>
							</AnimatedContent>
							{selectedNavigationItem ? (
								<FieldGroup className="grid gap-4 border-t pt-6 sm:grid-cols-2">
									<p className="truncate text-sm font-medium sm:col-span-2">
										{selectedNavigationName}
									</p>
									<Field>
										<FieldLabel htmlFor="header-navigation-label">
											{t("headerNavigationLabel")}
										</FieldLabel>
										<Input
											id="header-navigation-label"
											maxLength={80}
											disabled={busy}
											value={
												selectedNavigationItem.labels[navigationLanguage]
											}
											onChange={(event) =>
												updateNavigationItem(selectedNavigationIndex, {
													labels: {
														...selectedNavigationItem.labels,
													[navigationLanguage]: event.target.value,
													},
												})
											}
										/>
									</Field>
									<Field
										orientation="horizontal"
										className="min-h-11 rounded-md border bg-background px-3"
									>
										<FieldContent>
											<FieldLabel htmlFor="header-navigation-visible">
												{t("headerNavigationVisible")}
											</FieldLabel>
										</FieldContent>
										<Switch
											id="header-navigation-visible"
											disabled={busy}
											checked={selectedNavigationItem.visible}
											onCheckedChange={(visible) =>
												updateNavigationItem(selectedNavigationIndex, {
													visible,
												})
											}
										/>
									</Field>
								</FieldGroup>
							) : null}
						</FieldSet>
					) : null}
					{showHero ? (
						<>
							<Field>
								<FieldLabel htmlFor="shiny-text">{t("shinyText")}</FieldLabel>
								<Input
									id="shiny-text"
									maxLength={120}
									placeholder={t("heroTitle")}
									value={form.shiny_text}
									onChange={(event) =>
										setForm({ ...form, shiny_text: event.target.value })
									}
								/>
								<FieldDescription>{t("shinyTextDesc")}</FieldDescription>
							</Field>
							<div className="grid gap-7 sm:grid-cols-2">
								<Field>
									<FieldLabel htmlFor="shiny-base-color">
										{t("shinyBaseColor")}
									</FieldLabel>
									<Input
										id="shiny-base-color"
										type="color"
										value={form.shiny_base_color}
										className="h-10"
										onChange={(event) =>
											setForm({
												...form,
												shiny_base_color: event.target.value,
											})
										}
									/>
								</Field>
								<Field>
									<FieldLabel htmlFor="shiny-highlight-color">
										{t("shinyHighlightColor")}
									</FieldLabel>
									<Input
										id="shiny-highlight-color"
										type="color"
										value={form.shiny_highlight_color}
										className="h-10"
										onChange={(event) =>
											setForm({
												...form,
												shiny_highlight_color: event.target.value,
											})
										}
									/>
								</Field>
							</div>
							<Field>
								<FieldLabel htmlFor="shiny-speed">{t("shinySpeed")}</FieldLabel>
								<Input
									id="shiny-speed"
									type="range"
									min="0.5"
									max="10"
									step="0.1"
									value={form.shiny_speed_seconds}
									onChange={(event) =>
										setForm({
											...form,
											shiny_speed_seconds: Number(event.target.value),
										})
									}
								/>
								<FieldDescription>
									{form.shiny_speed_seconds.toFixed(1)}s
								</FieldDescription>
							</Field>
							<Field orientation="horizontal">
								<FieldContent>
									<FieldLabel htmlFor="shiny-disabled">
										{t("shinyDisabled")}
									</FieldLabel>
									<FieldDescription>{t("shinyDisabledDesc")}</FieldDescription>
								</FieldContent>
								<Switch
									id="shiny-disabled"
									checked={form.shiny_disabled}
									onCheckedChange={(shiny_disabled) =>
										setForm({ ...form, shiny_disabled })
									}
								/>
							</Field>
						</>
					) : null}
				</FieldGroup>
			</CardContent>
			<CardFooter className="justify-end">
				<Button
					disabled={
						!ready ||
						busy ||
						!form.webapp_title.trim() ||
						!form.header_title.trim() ||
						form.header_navigation.some(
							(item) =>
								!item.href.trim() ||
								Object.values(item.labels).some((label) => !label.trim()),
						)
					}
					onClick={save}
				>
					{busy ? t("saving") : t("save")}
				</Button>
			</CardFooter>
		</Card>
	)
}
