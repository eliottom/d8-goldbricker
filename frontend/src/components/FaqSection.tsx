import { MessagesSquare } from "lucide-react"

import { HelpButton } from "@/components/HelpDialog"
import AnimatedContent from "@/components/reactbits/AnimatedContent"
import { useLandingText } from "@/components/SiteSettings"
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion"

const QUESTIONS = [1, 2, 3, 4, 5]

export default function FaqSection() {
	const t = useLandingText()

	return (
		<section id="faq" className="scroll-mt-16 py-8 sm:py-16 lg:py-24">
			<AnimatedContent distance={24} className="w-full">
				<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
					<h2 className="max-w-3xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
						{t("faqTitle")}
					</h2>
					<p className="mt-4 max-w-2xl text-base text-muted-foreground">
						{t("faqSubtitle")}
					</p>

					<div className="mt-12 grid items-start gap-8 sm:mt-16 lg:grid-cols-[2fr_1fr] lg:gap-16">
						<Accordion
							type="single"
							collapsible
							defaultValue="faq-1"
							className="rounded-xl border px-6"
						>
							{QUESTIONS.map((index) => (
								<AccordionItem
									key={index}
									value={`faq-${index}`}
									className="last:border-b-0"
								>
									<AccordionTrigger className="text-left text-base font-medium">
										{t(`faqQ${index}`)}
									</AccordionTrigger>
									<AccordionContent className="text-sm leading-6 text-muted-foreground">
										{t(`faqA${index}`)}
									</AccordionContent>
								</AccordionItem>
							))}
						</Accordion>

						<div className="flex flex-col items-center rounded-xl border p-8 text-center">
							<MessagesSquare
								className="size-10 stroke-[1.5]"
								aria-hidden="true"
							/>
							<h3 className="mt-5 text-base font-semibold">
								{t("faqSupportTitle")}
							</h3>
							<p className="mt-2 text-sm leading-6 text-muted-foreground">
								{t("faqSupportSubtitle")}
							</p>
							<HelpButton variant="default" className="mt-6 h-10 w-full">
								{t("faqSupportCta")}
							</HelpButton>
						</div>
					</div>
				</div>
			</AnimatedContent>
		</section>
	)
}
