import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import * as THREE from "three"

interface Board3DProps {
	grid: Uint8Array
	width: number
	height: number
	interactive: boolean
	onCell?: (index: number) => void
}

// World-space size of the board; cells are laid out inside [-BS/2, BS/2].
const BS = 20
const MAX_INSTANCES = 56 * 56

type ThreeCtx = {
	renderer: THREE.WebGLRenderer
	scene: THREE.Scene
	camera: THREE.PerspectiveCamera
	inst1: THREE.InstancedMesh
	inst2: THREE.InstancedMesh
	plane: THREE.Mesh
	grid?: THREE.GridHelper
	gridDiv: number
	dummy: THREE.Object3D
	ray: THREE.Raycaster
	target: THREE.Vector3
	az: number
	pol: number
	dist: number
}

/** A Three.js 3D board that mirrors the 2D <Board>: live cells are colored cubes. */
export function Board3D({ grid, width, height, interactive, onCell }: Board3DProps) {
	const mountRef = useRef<HTMLDivElement>(null)
	const ctxRef = useRef<ThreeCtx | null>(null)
	// Keep the latest props reachable from imperative event handlers.
	const latest = useRef({ grid, width, height, interactive, onCell })
	latest.current = { grid, width, height, interactive, onCell }

	// Build the Three.js scene once on mount.
	useEffect(() => {
		const mount = mountRef.current
		if (!mount) return

		const renderer = new THREE.WebGLRenderer({ antialias: true })
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
		renderer.domElement.style.width = "100%"
		renderer.domElement.style.height = "100%"
		renderer.domElement.style.display = "block"
		mount.appendChild(renderer.domElement)

		const scene = new THREE.Scene()
		scene.background = new THREE.Color(0x0a0c10)
		const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000)

		scene.add(new THREE.AmbientLight(0xffffff, 0.7))
		const d1 = new THREE.DirectionalLight(0xffffff, 0.9)
		d1.position.set(BS * 0.6, BS * 1.3, BS * 0.5)
		scene.add(d1)
		const d2 = new THREE.DirectionalLight(0x88aaff, 0.35)
		d2.position.set(-BS * 0.6, BS * 0.7, -BS * 0.6)
		scene.add(d2)

		const plane = new THREE.Mesh(
			new THREE.PlaneGeometry(BS, BS),
			new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.95 }),
		)
		plane.rotation.x = -Math.PI / 2
		scene.add(plane)

		const box = new THREE.BoxGeometry(1, 1, 1)
		const m1 = new THREE.MeshStandardMaterial({ color: 0x4c9dff, roughness: 0.4, metalness: 0.05, emissive: 0x0a2a5a, emissiveIntensity: 0.45 })
		const m2 = new THREE.MeshStandardMaterial({ color: 0xff6b5e, roughness: 0.4, metalness: 0.05, emissive: 0x5a140f, emissiveIntensity: 0.45 })
		const inst1 = new THREE.InstancedMesh(box, m1, MAX_INSTANCES)
		const inst2 = new THREE.InstancedMesh(box, m2, MAX_INSTANCES)
		inst1.count = 0
		inst2.count = 0
		scene.add(inst1, inst2)

		const ctx: ThreeCtx = {
			renderer, scene, camera, inst1, inst2, plane,
			gridDiv: 0, dummy: new THREE.Object3D(), ray: new THREE.Raycaster(),
			target: new THREE.Vector3(0, 0, 0), az: -0.6, pol: 0.95, dist: BS * 1.7,
		}
		ctxRef.current = ctx

		function resize() {
			const size = Math.max(1, mount.getBoundingClientRect().width)
			renderer.setSize(size, size, false)
			camera.aspect = 1
			camera.updateProjectionMatrix()
		}
		function updateCamera() {
			const t = ctx.target, sp = Math.sin(ctx.pol), cp = Math.cos(ctx.pol)
			camera.position.set(t.x + ctx.dist * sp * Math.sin(ctx.az), t.y + ctx.dist * cp, t.z + ctx.dist * sp * Math.cos(ctx.az))
			camera.lookAt(t)
		}

		let raf = 0
		let dragging = false
		let moved = 0
		let lastX = 0
		let lastY = 0

		function animate() {
			raf = requestAnimationFrame(animate)
			if (!dragging && !latest.current.interactive) ctx.az += 0.0016
			updateCamera()
			renderer.render(scene, camera)
		}

		function onDown(e: PointerEvent) {
			dragging = true
			moved = 0
			lastX = e.clientX
			lastY = e.clientY
			try { renderer.domElement.setPointerCapture(e.pointerId) } catch { /* noop */ }
		}
		function onMove(e: PointerEvent) {
			if (!dragging) return
			const dx = e.clientX - lastX, dy = e.clientY - lastY
			lastX = e.clientX
			lastY = e.clientY
			moved += Math.abs(dx) + Math.abs(dy)
			ctx.az -= dx * 0.008
			ctx.pol = Math.max(0.2, Math.min(1.45, ctx.pol - dy * 0.006))
		}
		function onUp(e: PointerEvent) {
			dragging = false
			const st = latest.current
			if (moved < 6 && st.interactive && st.onCell) {
				const rect = mount.getBoundingClientRect()
				const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
				const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
				ctx.ray.setFromCamera(new THREE.Vector2(nx, ny), camera)
				const hit = ctx.ray.intersectObject(plane, false)
				if (hit.length) {
					const cell = BS / st.width
					const x = Math.floor((hit[0].point.x + BS / 2) / cell)
					const y = Math.floor((hit[0].point.z + BS / 2) / cell)
					if (x >= 0 && y >= 0 && x < st.width && y < st.height) st.onCell(y * st.width + x)
				}
			}
		}
		function onWheel(e: WheelEvent) {
			e.preventDefault()
			ctx.dist = Math.max(BS * 0.7, Math.min(BS * 3.2, ctx.dist * (1 + (e.deltaY > 0 ? 0.08 : -0.08))))
		}

		const el = renderer.domElement
		el.addEventListener("pointerdown", onDown)
		el.addEventListener("pointermove", onMove)
		el.addEventListener("pointerup", onUp)
		el.addEventListener("wheel", onWheel, { passive: false })
		window.addEventListener("resize", resize)

		resize()
		updateCamera()
		animate()

		return () => {
			cancelAnimationFrame(raf)
			window.removeEventListener("resize", resize)
			el.removeEventListener("pointerdown", onDown)
			el.removeEventListener("pointermove", onMove)
			el.removeEventListener("pointerup", onUp)
			el.removeEventListener("wheel", onWheel)
			if (ctx.grid) {
				ctx.grid.geometry.dispose()
				;(ctx.grid.material as THREE.Material).dispose()
			}
			box.dispose()
			m1.dispose()
			m2.dispose()
			renderer.dispose()
			if (mount.contains(el)) mount.removeChild(el)
			ctxRef.current = null
		}
	}, [])

	// Update the instanced cubes whenever the grid changes.
	useEffect(() => {
		const ctx = ctxRef.current
		if (!ctx) return
		if (ctx.gridDiv !== width) {
			if (ctx.grid) {
				ctx.scene.remove(ctx.grid)
				ctx.grid.geometry.dispose()
				;(ctx.grid.material as THREE.Material).dispose()
			}
			const gh = new THREE.GridHelper(BS, width, 0x33405a, 0x1c2430)
			gh.position.y = 0.02
			ctx.scene.add(gh)
			ctx.grid = gh
			ctx.gridDiv = width
		}
		const cell = BS / width
		const s = cell * 0.86
		const hgt = cell * 0.9
		let c1 = 0
		let c2 = 0
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const v = grid[y * width + x]
				if (!v) continue
				ctx.dummy.position.set(-BS / 2 + (x + 0.5) * cell, hgt / 2, -BS / 2 + (y + 0.5) * cell)
				ctx.dummy.scale.set(s, hgt, s)
				ctx.dummy.rotation.set(0, 0, 0)
				ctx.dummy.updateMatrix()
				if (v === 1) ctx.inst1.setMatrixAt(c1++, ctx.dummy.matrix)
				else ctx.inst2.setMatrixAt(c2++, ctx.dummy.matrix)
			}
		}
		ctx.inst1.count = c1
		ctx.inst2.count = c2
		ctx.inst1.instanceMatrix.needsUpdate = true
		ctx.inst2.instanceMatrix.needsUpdate = true
	}, [grid, width, height])

	const boxStyle: CSSProperties = { cursor: interactive ? "crosshair" : "grab" }
	return (
		<div
			ref={mountRef}
			className="w-full max-w-[600px] aspect-square rounded-xl border border-white/10 bg-[#0a0c10] touch-none overflow-hidden"
			style={boxStyle}
		/>
	)
}
