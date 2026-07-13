import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"

// In GitHub Codespaces the dev server is reached through an HTTPS-forwarded
// URL on port 443, so the HMR client must be told to use that port.
const inCodespaces = !!process.env.CODESPACES

export default defineConfig({
	plugins: [react(), tailwindcss()],
	server: {
		host: true, // listen on 0.0.0.0 so forwarded ports (Codespaces) work
		port: 5173,
		hmr: inCodespaces ? { clientPort: 443 } : undefined,
		proxy: {
			"/ws": { target: "ws://localhost:8787", ws: true },
		},
	},
})
