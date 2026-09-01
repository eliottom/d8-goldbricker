import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/** shadcn-style className combiner. */
export function cn(...inputs: ClassValue[]): string {
	return twMerge(clsx(inputs))
}

export function formatPrice(cents: number, currency = "JPY"): string {
	if (cents === 0) return "Free"
	const amount = currency === "JPY" ? cents : cents / 100
	try {
		return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount)
	} catch {
		return `${amount} ${currency}`
	}
}
