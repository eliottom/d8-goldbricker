import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath, URL } from "node:url"

const backendPort = process.env.JUNGLE_BACKEND_PORT ?? "8000"
const hmrClientPort = Number(process.env.JUNGLE_FRONTEND_PORT ?? 443)

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: {
		alias: {
			"@cell-wars/shared": fileURLToPath(
				new URL("../packages/shared/src/index.ts", import.meta.url),
			),
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
	server: {
		host: true, // listen on 0.0.0.0 so Codespaces port-forwarding works
		port: 5173,
		strictPort: true,
		cors: true,
		allowedHosts: true,
		hmr: { clientPort: hmrClientPort },
		proxy: {
			"/api": { target: `http://localhost:${backendPort}`, changeOrigin: true },
			"/ws": { target: `ws://localhost:${backendPort}`, ws: true },
		},
	},
	preview: {
		host: true,
		port: 4173,
		strictPort: true,
		allowedHosts: true,
	},
})
