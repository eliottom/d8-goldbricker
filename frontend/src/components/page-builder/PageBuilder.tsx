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
import { GripVertical, Lock, RotateCcw } from "lucide-react"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"

import { useSiteSettings } from "@/components/SiteSettings"
import SiteSettingsCard from "@/components/SiteSettingsCard"
import SidebarContentLayout from "@/components/layouts/SidebarContentLayout"
import CreditsEditor from "@/components/page-builder/CreditsEditor"
import LandingContentEditor, {
	LANDING_BLOCK_LABELS,
	type LandingContentSection,
} from "@/components/page-builder/LandingContentEditor"
import ProjectInfoEditor from "@/components/page-builder/ProjectInfoEditor"
import { showNotification } from "@/components/sync-notification"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/i18n"
import {
	api,
	DEFAULT_LANDING_SECTION_ORDER,
	type LandingSectionId,
} from "@/lib/api"
import { cn } from "@/lib/utils"

interface SortableRowProps {
	id: LandingSectionId
	label: string
	position: number
	selected: boolean
	busy: boolean
	dragLabel: string
	onSelect: () => void
}

function SortableRow({
	id,
	label,
	position,
	selected,
	busy,
	dragLabel,
	onSelect,
}: SortableRowProps) {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id, disabled: busy })

	return (
		<li
			ref={setNodeRef}
			style={{
				transform: CSS.Transform.toString(transform),
				transition,
			}}
			className={cn(
				"flex items-center gap-1 overflow-hidden rounded-md border p-1",
				isDragging && "relative z-10 opacity-70 shadow-lg",
			)}
		>
			<Button
				type="button"
				variant="ghost"
				size="icon"
				className="size-11 touch-none cursor-grab text-muted-foreground active:cursor-grabbing [&_svg]:size-3"
				disabled={busy}
				aria-label={`${dragLabel}: ${label}`}
				{...attributes}
				{...listeners}
			>
				<GripVertical />
			</Button>
			<Button
				type="button"
				variant={selected ? "secondary" : "ghost"}
				className="min-h-11 min-w-0 flex-1 justify-start px-2"
				aria-pressed={selected}
				onClick={onSelect}
			>
				<span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
					{position}
				</span>
				<span className="truncate">{label}</span>
			</Button>
		</li>
	)
}

function FixedRow({
	label,
	position,
	selected,
	onSelect,
}: {
	label: string
	position: number
	selected: boolean
	onSelect: () => void
}) {
	return (
		<li className="flex items-center gap-1 overflow-hidden rounded-md border border-dashed p-1">
			<span
				className="flex size-11 shrink-0 items-center justify-center text-muted-foreground"
				aria-hidden="true"
			>
				<Lock className="size-3" />
			</span>
			<Button
				type="button"
				variant={selected ? "secondary" : "ghost"}
				className="min-h-11 min-w-0 flex-1 justify-start px-2"
				aria-pressed={selected}
				onClick={onSelect}
			>
				<span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs text-muted-foreground">
					{position}
				</span>
				<span className="min-w-0 flex-1 truncate text-left">{label}</span>
			</Button>
		</li>
	)
}

function SectionEditor({
	section,
	busy,
	onDelete,
	onDeleteSection,
}: {
	section: LandingContentSection
	busy: boolean
	onDelete?: () => void
	onDeleteSection: (id: LandingSectionId) => void
}) {
	return (
		<div className="flex min-w-0 flex-col gap-6">
			{section === "header" ? (
				<SiteSettingsCard
					scope="header"
					onDeleteNavigationItem={(id) =>
						onDeleteSection(id as LandingSectionId)
					}
				/>
			) : null}
			<LandingContentEditor
				section={section}
				deleting={busy}
				onDelete={onDelete}
			/>
			{section === "project-info" ? <ProjectInfoEditor /> : null}
			{section === "credits" ? <CreditsEditor /> : null}
		</div>
	)
}

export default function PageBuilder() {
	const { t } = useI18n()
	const { settings, ready, setSettings } = useSiteSettings()
	const [searchParams, setSearchParams] = useSearchParams()
	const requestedSection = searchParams.get("block") ?? searchParams.get("view")
	const requestedSectionIsVisible =
		requestedSection === "header" ||
		requestedSection === "footer" ||
		settings.landing_section_order.includes(requestedSection as LandingSectionId)
	const selected: LandingContentSection =
		requestedSection &&
		requestedSectionIsVisible &&
		Object.prototype.hasOwnProperty.call(LANDING_BLOCK_LABELS, requestedSection)
			? (requestedSection as LandingContentSection)
			: "header"
	const [order, setOrder] = useState<LandingSectionId[]>(
		settings.landing_section_order,
	)
	const [busy, setBusy] = useState(false)
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	)

	useEffect(() => {
		if (!busy) setOrder(settings.landing_section_order)
	}, [busy, settings.landing_section_order])

	const selectSection = (section: LandingContentSection) => {
		setSearchParams(section === "header" ? {} : { block: section }, {
			replace: true,
		})
	}

	const saveOrder = async (
		nextOrder: LandingSectionId[],
		previousOrder: LandingSectionId[],
		successMessage = t("feedbackSaved"),
	) => {
		setBusy(true)
		setOrder(nextOrder)
		try {
			const result = await api.adminSetLandingSectionOrder(nextOrder)
			setSettings(result.settings)
			showNotification("success", successMessage)
			return true
		} catch (reason) {
			setOrder(previousOrder)
			showNotification(
				"error",
				reason instanceof Error ? reason.message : t("authError"),
			)
			return false
		} finally {
			setBusy(false)
		}
	}

	const handleDragEnd = ({ active, over }: DragEndEvent) => {
		if (busy || !over || active.id === over.id) return
		const from = order.indexOf(active.id as LandingSectionId)
		const to = order.indexOf(over.id as LandingSectionId)
		if (from < 0 || to < 0) return
		void saveOrder(arrayMove(order, from, to), order)
	}

	const deleteSection = async (sectionId: LandingSectionId) => {
		const index = order.indexOf(sectionId)
		if (busy || index < 0) return
		const nextOrder = order.filter((item) => item !== sectionId)
		if (
			(await saveOrder(nextOrder, order, t("feedbackDeleted"))) &&
			selected === sectionId
		) {
			selectSection(nextOrder[index] ?? nextOrder[index - 1] ?? "header")
		}
	}

	const isDefaultOrder =
		order.length === DEFAULT_LANDING_SECTION_ORDER.length &&
		order.every(
			(sectionId, index) => sectionId === DEFAULT_LANDING_SECTION_ORDER[index],
		)

	return (
		<div className="mx-auto flex max-w-7xl flex-col gap-6">
			<div>
				<h2 className="text-2xl font-bold">{t("adminLandingLayout")}</h2>
				<p className="text-muted-foreground">{t("landingLayoutSubtitle")}</p>
			</div>

			<SidebarContentLayout
				sidebar={
					<div className="flex flex-col gap-4">
						{ready ? (
							<ol className="flex flex-col gap-2">
								<FixedRow
									label={t(LANDING_BLOCK_LABELS.header)}
									position={1}
									selected={selected === "header"}
									onSelect={() => selectSection("header")}
								/>
								<DndContext
									sensors={sensors}
									collisionDetection={closestCenter}
									onDragEnd={handleDragEnd}
								>
									<SortableContext
										items={order}
										strategy={verticalListSortingStrategy}
									>
										{order.map((sectionId, index) => (
											<SortableRow
												key={sectionId}
												id={sectionId}
												label={t(LANDING_BLOCK_LABELS[sectionId])}
												position={index + 2}
												selected={selected === sectionId}
												busy={busy}
												dragLabel={t("landingLayoutDrag")}
												onSelect={() => selectSection(sectionId)}
											/>
										))}
									</SortableContext>
								</DndContext>
								<FixedRow
									label={t(LANDING_BLOCK_LABELS.footer)}
									position={order.length + 2}
									selected={selected === "footer"}
									onSelect={() => selectSection("footer")}
								/>
							</ol>
						) : (
							<div className="flex flex-col gap-2">
								{Array.from({ length: 8 }, (_, index) => (
									<Skeleton key={index} className="h-12 w-full" />
								))}
							</div>
						)}
						<Button
							type="button"
							variant="outline"
							className="w-full"
							disabled={!ready || busy || isDefaultOrder}
							onClick={() =>
								void saveOrder([...DEFAULT_LANDING_SECTION_ORDER], order)
							}
						>
							<RotateCcw data-icon="inline-start" />
							{t("landingLayoutRestore")}
						</Button>
					</div>
				}
			>
				<SectionEditor
					section={selected}
					busy={busy}
					onDeleteSection={(sectionId) => void deleteSection(sectionId)}
					onDelete={
						selected === "header" || selected === "footer"
							? undefined
							: () => void deleteSection(selected)
					}
				/>
			</SidebarContentLayout>
		</div>
	)
}
