import { Fragment, useEffect, type ReactNode } from "react"
import { useReducedMotion } from "motion/react"

import Credits from "@/components/Credits"
import FaqSection from "@/components/FaqSection"
import FeatureShowcase from "@/components/FeatureShowcase"
import HeroSection from "@/components/HeroSection"
import PiecesSection from "@/components/PiecesSection"
import PlaySection from "@/components/PlaySection"
import ProjectInfoSection from "@/components/ProjectInfoSection"
import SiteFooter from "@/components/SiteFooter"
import StackMarquee from "@/components/StackMarquee"
import { useSiteSettings } from "@/components/SiteSettings"
import type { LandingSectionId } from "@/lib/api"

const sections: Record<LandingSectionId, ReactNode> = {
	hero: <HeroSection />,
	features: <FeatureShowcase />,
	pieces: <PiecesSection />,
	"project-info": <ProjectInfoSection />,
	stack: <StackMarquee />,
	credits: <Credits />,
	play: <PlaySection />,
	faq: <FaqSection />,
}

export default function Landing() {
	const prefersReducedMotion = useReducedMotion()
	const { settings } = useSiteSettings()

	useEffect(() => {
		if (!window.location.hash) return
		const target = document.querySelector(window.location.hash)
		requestAnimationFrame(() =>
			target?.scrollIntoView({
				behavior: prefersReducedMotion ? "auto" : "smooth",
				block: "start",
			}),
		)
	}, [prefersReducedMotion])

	return (
		<main>
			{settings.landing_section_order.map((sectionId) => (
				<Fragment key={sectionId}>{sections[sectionId]}</Fragment>
			))}

			<SiteFooter />
		</main>
	)
}
