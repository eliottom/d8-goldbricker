import { PawPrint } from "lucide-react"

import { useLandingText } from "@/components/SiteSettings"
import { cn } from "@/lib/utils"

const Logo = ({ className }: { className?: string }) => {
	const t = useLandingText()

	return (
		<div className={cn("flex items-center gap-2.5", className)}>
			<span className="flex size-9 items-center justify-center rounded-full border bg-background shadow-xs">
				<PawPrint className="size-4.5" aria-hidden="true" />
			</span>
			<span className="text-xl font-bold">{t("brand")}</span>
		</div>
	)
}

export default Logo
