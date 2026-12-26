import type { SiteLocale } from "@/lib/content/site-copy"

export interface Testimonial {
  /** Word for word what they said, in the language they said it. */
  quote: string
  /** The language of `quote`, so a screen reader pronounces it right. */
  quoteLocale: SiteLocale
  name: string
  /** "DJ, Córdoba" — whatever they asked to be called. */
  role: Record<SiteLocale, string>
  /** Where they said yes to being quoted: a mail, a message, a date. */
  permission: string
}

/**
 * Real quotes, from real people, with their permission. Nothing else.
 *
 * Empty until there is one, and the landing renders nothing while it is: no
 * placeholder, no "coming soon". Never write an example here — an invented
 * testimonial on a page that sells is a lie with a name under it.
 */
export const TESTIMONIALS: readonly Testimonial[] = []
