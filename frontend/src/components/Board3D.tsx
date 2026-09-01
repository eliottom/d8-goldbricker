import { useEffect, useRef } from "react"
import * as THREE from "three"
import {
	COLS,
	ROWS,
	EMOJI_OF,
	pieceAt,
	terrainKind,
	type GameState,
} from "@cell-wars/shared"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"
import type { Coord } from "./Board"
import type { CaptureCutInEvent } from "./CaptureCutInOverlay"

interface Board3DProps {
	state: GameState
	selected: Coord | null
	legal: Coord[]
	hints: Coord[]
	flip: boolean
	disabled: boolean
	captureEvent: CaptureCutInEvent | null
	onCell: (col: number, row: number) => void
}

const TERRAIN_COLOR: Record<string, number> = {
	land: 0x20303a,
	water: 0x12507a,
	trap: 0x5a3a12,
	den: 0x4a2a5a,
}

function tileX(col: number): number {
	return col - (COLS - 1) / 2
}
function tileZ(row: number): number {
	return row - (ROWS - 1) / 2
}

function emojiTexture(glyph: string): THREE.Texture {
	const size = 128
	const canvas = document.createElement("canvas")
	canvas.width = size
	canvas.height = size
	const ctx = canvas.getContext("2d")!
	ctx.clearRect(0, 0, size, size)
	ctx.font = "96px system-ui, \"Apple Color Emoji\", \"Noto Color Emoji\", sans-serif"
	ctx.textAlign = "center"
	ctx.textBaseline = "middle"
	ctx.fillText(glyph, size / 2, size / 2 + 6)
	const tex = new THREE.Texture(canvas)
	tex.needsUpdate = true
	return tex
}

interface SceneRefs {
	renderer: THREE.WebGLRenderer
	scene: THREE.Scene
	camera: THREE.PerspectiveCamera
	board: THREE.Group
	pieces: THREE.Group
	markers: THREE.Group
	tiles: THREE.Mesh[]
	pieceGroups: Map<string, THREE.Group>
	impact: {
		shakeUntil: number
		particles: Array<{
			mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
			velocity: THREE.Vector3
			born: number
		}>
		slams: Array<{ group: THREE.Group; born: number }>
	}
	raf: number
	dispose: () => void
}

export default function Board3D({
	state,
	selected,
	legal,
	hints,
	flip,
	disabled,
	captureEvent,
	onCell,
}: Board3DProps) {
	const prefersReducedMotion = useReducedMotion()
	const mountRef = useRef<HTMLDivElement | null>(null)
	const refs = useRef<SceneRefs | null>(null)
	const onCellRef = useRef(onCell)
	onCellRef.current = onCell

	// One-time scene setup.
	useEffect(() => {
		const mount = mountRef.current
		if (!mount) return

		const scene = new THREE.Scene()
		scene.background = new THREE.Color(0x0b0d12)

		const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100)
		const renderer = new THREE.WebGLRenderer({ antialias: true })
		renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
		mount.appendChild(renderer.domElement)

		scene.add(new THREE.AmbientLight(0xffffff, 0.7))
		const dir = new THREE.DirectionalLight(0xffffff, 0.9)
		dir.position.set(4, 10, 6)
		scene.add(dir)

		const board = new THREE.Group()
		scene.add(board)

		const tiles: THREE.Mesh[] = []
		const tileGeo = new THREE.BoxGeometry(0.92, 0.2, 0.92)
		for (let r = 0; r < ROWS; r++) {
			for (let c = 0; c < COLS; c++) {
				const kind = terrainKind(c, r)
				const mat = new THREE.MeshStandardMaterial({ color: TERRAIN_COLOR[kind] })
				const mesh = new THREE.Mesh(tileGeo, mat)
				mesh.position.set(tileX(c), 0, tileZ(r))
				mesh.userData = { col: c, row: r }
				board.add(mesh)
				tiles.push(mesh)
			}
		}

		const pieces = new THREE.Group()
		const markers = new THREE.Group()
		board.add(pieces)
		board.add(markers)

		// Manual orbit (drag to rotate around the board centre).
		// The board group is rotated so its long (9-tile) axis runs left-right,
		// which fills a widescreen frame; CENTER/HALF describe the world-space
		// axis-aligned bounding box AFTER that rotation.
		const CENTER = new THREE.Vector3(0, 0.4, 0)
		const HALF = new THREE.Vector3(ROWS / 2 + 0.5, 0.95, COLS / 2 + 0.5)
		let fitRadius = 15 // recomputed from fov + aspect + orbit angle
		let userZoom = 1 // 1 = auto-fit to fill the frame; wheel nudges it
		let radius = fitRadius
		let theta = 0
		let phi = 0.82
		let dragging = false
		let lastX = 0
		let lastY = 0
		const cameraBase = new THREE.Vector3()
		const pieceGroups = new Map<string, THREE.Group>()
		const impact: SceneRefs["impact"] = {
			shakeUntil: 0,
			particles: [],
			slams: [],
		}

		// Smallest orbit radius so every corner of the board box stays inside the
		// frustum, solved per-axis: R >= corner\u00b7dir + |corner\u00b7axis| / tan(fov/2).
		// Because it uses BOTH the horizontal and vertical FOV, the board fills the
		// width on landscape screens instead of only the height.
		function computeFit(): number {
			const vFov = (camera.fov * Math.PI) / 180
			const tanV = Math.tan(vFov / 2)
			const tanH = tanV * camera.aspect
			const dir = new THREE.Vector3(
				Math.sin(phi) * Math.sin(theta),
				Math.cos(phi),
				Math.sin(phi) * Math.cos(theta),
			).normalize()
			const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir)
			if (right.lengthSq() < 1e-6) right.set(1, 0, 0)
			right.normalize()
			const camUp = new THREE.Vector3().crossVectors(dir, right).normalize()
			let need = 4
			for (let sx = -1; sx <= 1; sx += 2)
				for (let sy = -1; sy <= 1; sy += 2)
					for (let sz = -1; sz <= 1; sz += 2) {
						const rel = new THREE.Vector3(HALF.x * sx, HALF.y * sy, HALF.z * sz)
						const along = rel.dot(dir)
						const a = Math.abs(rel.dot(right))
						const b = Math.abs(rel.dot(camUp))
						need = Math.max(need, along + a / tanH, along + b / tanV)
					}
			return need * 1.05
		}

		function updateCamera() {
			fitRadius = computeFit()
			radius = fitRadius * userZoom
			const x = radius * Math.sin(phi) * Math.sin(theta)
			const y = radius * Math.cos(phi)
			const z = radius * Math.sin(phi) * Math.cos(theta)
			camera.position.set(CENTER.x + x, CENTER.y + y, CENTER.z + z)
			camera.lookAt(CENTER)
			cameraBase.copy(camera.position)
		}

		const raycaster = new THREE.Raycaster()
		const pointer = new THREE.Vector2()
		let downX = 0
		let downY = 0

		function onPointerDown(e: PointerEvent) {
			dragging = true
			lastX = e.clientX
			lastY = e.clientY
			downX = e.clientX
			downY = e.clientY
		}
		function onPointerMove(e: PointerEvent) {
			if (!dragging) return
			theta -= (e.clientX - lastX) * 0.01
			phi = Math.min(1.4, Math.max(0.3, phi - (e.clientY - lastY) * 0.01))
			lastX = e.clientX
			lastY = e.clientY
			updateCamera()
		}
		function onPointerUp(e: PointerEvent) {
			dragging = false
			const moved = Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY)
			if (moved > 6) return // it was a drag, not a click
			const rect = renderer.domElement.getBoundingClientRect()
			pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
			pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
			raycaster.setFromCamera(pointer, camera)
			const hits = raycaster.intersectObjects(tiles, false)
			if (hits.length > 0) {
				const ud = hits[0].object.userData as { col: number; row: number }
				onCellRef.current(ud.col, ud.row)
			}
		}
		function onWheel(e: WheelEvent) {
			e.preventDefault()
			userZoom = Math.min(1.6, Math.max(0.55, userZoom + e.deltaY * 0.0015))
			updateCamera()
		}

		const el = renderer.domElement
		el.addEventListener("pointerdown", onPointerDown)
		window.addEventListener("pointermove", onPointerMove)
		window.addEventListener("pointerup", onPointerUp)
		el.addEventListener("wheel", onWheel, { passive: false })

		function resize() {
			const w = mountRef.current?.clientWidth || 400
			const h = mountRef.current?.clientHeight || 460
			// updateStyle=true (default) so the <canvas> CSS size matches the
			// container; passing false left it at device-pixel size and overflowed.
			renderer.setSize(w, h)
			camera.aspect = w / h
			camera.updateProjectionMatrix()
			updateCamera()
		}
		const ro = new ResizeObserver(resize)
		ro.observe(mount)
		resize()
		updateCamera()

		let raf = 0
		let lastFrame = performance.now()
		function animate() {
			raf = requestAnimationFrame(animate)
			const now = performance.now()
			const delta = Math.min((now - lastFrame) / 1000, 0.032)
			lastFrame = now

			for (let index = impact.particles.length - 1; index >= 0; index--) {
				const particle = impact.particles[index]
				const progress = (now - particle.born) / 620
				if (progress >= 1) {
					particle.mesh.removeFromParent()
					particle.mesh.geometry.dispose()
					particle.mesh.material.dispose()
					impact.particles.splice(index, 1)
					continue
				}
				particle.mesh.position.addScaledVector(particle.velocity, delta)
				particle.velocity.y -= 3.8 * delta
				particle.mesh.rotation.x += 4 * delta
				particle.mesh.rotation.z += 5 * delta
				particle.mesh.material.opacity = 1 - progress
			}
			for (let index = impact.slams.length - 1; index >= 0; index--) {
				const slam = impact.slams[index]
				const progress = Math.min((now - slam.born) / 260, 1)
				slam.group.position.y = 0.55 * (1 - progress) ** 2
				if (progress === 1) impact.slams.splice(index, 1)
			}

			camera.position.copy(cameraBase)
			if (now < impact.shakeUntil) {
				const strength = ((impact.shakeUntil - now) / 380) * 0.09
				camera.position.x += (Math.random() - 0.5) * strength
				camera.position.y += (Math.random() - 0.5) * strength
			}
			renderer.render(scene, camera)
		}
		animate()

		const dispose = () => {
			cancelAnimationFrame(raf)
			ro.disconnect()
			el.removeEventListener("pointerdown", onPointerDown)
			window.removeEventListener("pointermove", onPointerMove)
			window.removeEventListener("pointerup", onPointerUp)
			el.removeEventListener("wheel", onWheel)
			for (const particle of impact.particles) {
				particle.mesh.geometry.dispose()
				particle.mesh.material.dispose()
			}
			renderer.dispose()
			if (el.parentNode) el.parentNode.removeChild(el)
		}

		refs.current = {
			renderer,
			scene,
			camera,
			board,
			pieces,
			markers,
			tiles,
			pieceGroups,
			impact,
			raf,
			dispose,
		}
		return dispose
	}, [])

	// Rebuild pieces + markers whenever the position changes.
	useEffect(() => {
		const r = refs.current
		if (!r) return
		r.board.rotation.y = Math.PI / 2 + (flip ? Math.PI : 0)

		while (r.pieces.children.length) r.pieces.remove(r.pieces.children[0])
		while (r.markers.children.length) r.markers.remove(r.markers.children[0])
		r.pieceGroups.clear()

		const bodyGeo = new THREE.CylinderGeometry(0.34, 0.38, 0.5, 24)
		for (const p of state.pieces) {
			if (!p.alive) continue
			const color = p.owner === 1 ? 0x4c9dff : 0xff6b5e
			const body = new THREE.Mesh(
				bodyGeo,
				new THREE.MeshStandardMaterial({ color }),
			)
			body.position.set(0, 0.35, 0)

			const sprite = new THREE.Sprite(
				new THREE.SpriteMaterial({ map: emojiTexture(EMOJI_OF[p.animal]), transparent: true }),
			)
			sprite.position.set(0, 0.85, 0)
			sprite.scale.set(0.7, 0.7, 0.7)
			const group = new THREE.Group()
			group.position.set(tileX(p.col), 0, tileZ(p.row))
			group.add(body, sprite)
			r.pieces.add(group)
			r.pieceGroups.set(p.id, group)
		}

		const ringGeo = new THREE.TorusGeometry(0.42, 0.05, 8, 24)
		if (selected) {
			const sel = new THREE.Mesh(
				ringGeo,
				new THREE.MeshStandardMaterial({ color: 0xffd166 }),
			)
			sel.rotation.x = Math.PI / 2
			sel.position.set(tileX(selected.col), 0.16, tileZ(selected.row))
			r.markers.add(sel)
		}
		const dotGeo = new THREE.SphereGeometry(0.12, 12, 12)
		for (const d of legal) {
			const dot = new THREE.Mesh(
				dotGeo,
				new THREE.MeshStandardMaterial({ color: 0xffd166 }),
			)
			dot.position.set(tileX(d.col), 0.22, tileZ(d.row))
			r.markers.add(dot)
		}
		// Movement hints: green rings under own pieces that can move (shown only
		// when nothing is selected \u2014 see GameScreen).
		const hintGeo = new THREE.TorusGeometry(0.46, 0.035, 8, 24)
		for (const h of hints) {
			const ring = new THREE.Mesh(
				hintGeo,
				new THREE.MeshStandardMaterial({ color: 0x36d399, emissive: 0x0c3b2a }),
			)
			ring.rotation.x = Math.PI / 2
			ring.position.set(tileX(h.col), 0.14, tileZ(h.row))
			r.markers.add(ring)
		}
		// touch pieceAt/terrainKind so tree-shaking keeps consistent imports
		void pieceAt
	}, [state, selected, legal, flip, hints])

	useEffect(() => {
		const r = refs.current
		if (!r || !captureEvent || prefersReducedMotion) return

		const now = performance.now()
		r.impact.shakeUntil = now + 380
		const attacker = r.pieceGroups.get(captureEvent.attacker.id)
		if (attacker) {
			attacker.position.y = 0.55
			r.impact.slams.push({ group: attacker, born: now })
		}

		const color =
			captureEvent.isSpecial === "giant-slayer"
				? 0xffd166
				: captureEvent.defender.owner === 1
					? 0x4c9dff
					: 0xff6b5e
		for (let index = 0; index < 14; index++) {
			const angle = (index / 14) * Math.PI * 2
			const mesh = new THREE.Mesh(
				new THREE.TetrahedronGeometry(0.07 + (index % 3) * 0.025),
				new THREE.MeshStandardMaterial({
					color,
					emissive: color,
					emissiveIntensity: 0.35,
					transparent: true,
				}),
			)
			mesh.position.set(
				tileX(captureEvent.position.col),
				0.72,
				tileZ(captureEvent.position.row),
			)
			r.board.add(mesh)
			r.impact.particles.push({
				mesh,
				velocity: new THREE.Vector3(
					Math.cos(angle) * (0.8 + (index % 4) * 0.18),
					1.4 + (index % 3) * 0.25,
					Math.sin(angle) * (0.8 + (index % 4) * 0.18),
				),
				born: now,
			})
		}
	}, [captureEvent, prefersReducedMotion])

	return (
		<div
			className={cn(
				"h-[clamp(16rem,58dvh,46rem)] min-h-0 w-full max-w-6xl touch-none overflow-hidden rounded-lg border bg-card shadow-sm md:h-[min(72dvh,46rem)] [&_canvas]:block [&_canvas]:size-full",
				disabled && "pointer-events-none",
			)}
			ref={mountRef}
			aria-disabled={disabled}
		/>
	)
}
