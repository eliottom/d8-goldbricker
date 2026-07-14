import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { fileURLToPath, URL } from "node:url"

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			"@cell-wars/shared": fileURLToPath(
				new URL("../packages/shared/src/index.ts", import.meta.url),
			),
		},
	},
	server: {
		host: true, // listen on 0.0.0.0 so Codespaces port-forwarding works
		port: 5173,
		strictPort: true,
		cors: true,
		// Allow the *.app.github.dev forwarded host (fixes Codespaces 404/blocked host).
		allowedHosts: true,
		hmr: { clientPort: 443 },
	},
	preview: {
		host: true,
		port: 4173,
		strictPort: true,
		allowedHosts: true,
	},
})
