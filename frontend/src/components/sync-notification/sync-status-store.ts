import { create } from "zustand"
import { getIntervals, getSource } from "./config"
import type { NotificationTone, SyncPhase, SyncSnapshot } from "./types"

export type { SyncPhase } from "./types"

interface SyncStatusState {
	phase: SyncPhase
	progress: number
	message: string | null
	resource: string | null
	itemsCount: number
	runId: number | null
	dismissed: boolean
	notificationTitle: string | null
	notificationTone: NotificationTone | null

	_watching: boolean
	_pollId: number | null
	_dismissId: number | null
	_notificationId: number | null

	startPolling: () => void
	stopPolling: () => void
	refreshOnce: () => Promise<void>
	dismiss: () => void
	notify: (tone: NotificationTone, title: string) => void
}

export const useSyncStatusStore = create<SyncStatusState>()((set, get) => {
	const scheduleNext = (delayOverride?: number) => {
		if (!get()._watching) return
		const { _pollId } = get()
		if (_pollId != null) window.clearTimeout(_pollId)
		const { runningMs, idleMs } = getIntervals()
		const delay = delayOverride ?? (get().phase === "running" ? runningMs : idleMs)
		const id = window.setTimeout(async () => {
			await get().refreshOnce()
			scheduleNext()
		}, delay)
		set({ _pollId: id })
	}

	return {
		phase: "idle",
		progress: 0,
		message: null,
		resource: null,
		itemsCount: 0,
		runId: null,
		dismissed: false,
		notificationTitle: null,
		notificationTone: null,
		_watching: false,
		_pollId: null,
		_dismissId: null,
		_notificationId: null,

		startPolling: () => {
			void get().refreshOnce()
			if (!get()._watching) set({ _watching: true })
			scheduleNext(getIntervals().runningMs)
		},

		stopPolling: () => {
			const { _pollId } = get()
			if (_pollId != null) window.clearTimeout(_pollId)
			set({ _watching: false, _pollId: null })
		},

		refreshOnce: async () => {
			const source = getSource()
			if (source == null) return
			let snap: SyncSnapshot
			try {
				snap = await source()
			} catch {
				return
			}

			const prevPhase = get().phase

			if (snap.phase === "running") {
				const { _dismissId } = get()
				if (_dismissId != null) window.clearTimeout(_dismissId)
				set({
					phase: "running",
					progress: snap.progress,
					message: snap.message,
					resource: snap.resource,
					itemsCount: snap.itemsCount,
					runId: snap.runId,
					dismissed: false,
					_dismissId: null,
				})
				return
			}

			if (prevPhase === "running") {
				const phase: SyncPhase = snap.phase === "error" ? "error" : "success"
				set({
					phase,
					progress: 100,
					message: snap.message,
					itemsCount: snap.itemsCount || get().itemsCount,
				})
				const dismissId = window.setTimeout(() => {
					set({ phase: "idle", _dismissId: null })
				}, getIntervals().autoDismissMs)
				set({ _dismissId: dismissId })
			}
		},

		dismiss: () => {
			const { _dismissId, _notificationId } = get()
			if (_dismissId != null) window.clearTimeout(_dismissId)
			if (_notificationId != null) window.clearTimeout(_notificationId)
			set({
				phase: "idle",
				dismissed: true,
				notificationTitle: null,
				notificationTone: null,
				_dismissId: null,
				_notificationId: null,
			})
		},

		notify: (tone, title) => {
			const { _notificationId } = get()
			if (_notificationId != null) window.clearTimeout(_notificationId)
			set({ notificationTitle: title, notificationTone: tone })
			const notificationId = window.setTimeout(() => {
				set({
					notificationTitle: null,
					notificationTone: null,
					_notificationId: null,
				})
			}, getIntervals().idleMs)
			set({ _notificationId: notificationId })
		},
	}
})

export function showNotification(tone: NotificationTone, title: string): void {
	useSyncStatusStore.getState().notify(tone, title)
}
