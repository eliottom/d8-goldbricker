import { useState } from "react"
import Menu, { type GameConfig } from "./components/Menu"
import GameScreen from "./components/GameScreen"

export default function App() {
	const [config, setConfig] = useState<GameConfig | null>(null)

	return (
		<div className="app">
			{config ? (
				<GameScreen config={config} onBack={() => setConfig(null)} />
			) : (
				<Menu onStart={setConfig} />
			)}
			<p className="footer">{"Jungle Clash \u00B7 React + TypeScript + FastAPI"}</p>
		</div>
	)
}
