// Tiny Web Audio sound kit — no asset files, everything is synthesised, so it
// works offline and adds no bundle weight. The AudioContext is created lazily
// on the first call (which always follows a user click), satisfying browser
// autoplay rules.

let ctx: AudioContext | null = null
let muted = false

function getCtx(): AudioContext | null {
	if (typeof window === "undefined" || muted) return null
	try {
		const AC =
			window.AudioContext ||
			(window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
		if (!ctx) ctx = new AC()
		if (ctx.state === "suspended") void ctx.resume()
		return ctx
	} catch {
		return null
	}
}

export function setMuted(value: boolean) {
	muted = value
}

function note(
	c: AudioContext,
	freq: number,
	start: number,
	dur: number,
	type: OscillatorType,
	peak = 0.2,
) {
	const osc = c.createOscillator()
	const gain = c.createGain()
	osc.type = type
	osc.frequency.setValueAtTime(freq, start)
	// Click-free envelope.
	gain.gain.setValueAtTime(0.0001, start)
	gain.gain.exponentialRampToValueAtTime(peak, start + 0.02)
	gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
	osc.connect(gain).connect(c.destination)
	osc.start(start)
	osc.stop(start + dur + 0.03)
}

/** Comedic downward “OH-OO” when a piece is captured. */
export function playCapture() {
	const c = getCtx()
	if (!c) return
	const t = c.currentTime
	note(c, 300, t, 0.18, "sawtooth", 0.28) // "OH"
	note(c, 196, t + 0.16, 0.3, "sawtooth", 0.28) // "OO"
}

/** Bright ascending fanfare on a win. */
export function playWin() {
	const c = getCtx()
	if (!c) return
	const t = c.currentTime
	const arp = [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6
	arp.forEach((f, i) => note(c, f, t + i * 0.12, 0.24, "triangle", 0.24))
	note(c, 1318.51, t + 0.5, 0.45, "triangle", 0.22) // E6 flourish
}

/** Soft descending motif on a loss. */
export function playLose() {
	const c = getCtx()
	if (!c) return
	const t = c.currentTime
	const dn = [392, 330, 262, 196] // G4 E4 C4 G3
	dn.forEach((f, i) => note(c, f, t + i * 0.15, 0.28, "sawtooth", 0.18))
}
