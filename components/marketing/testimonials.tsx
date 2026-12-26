import { TESTIMONIALS, type Testimonial } from "@/lib/content/testimonials"
import type { SiteLocale } from "@/lib/content/site-copy"

/** Renders nothing until `lib/content/testimonials.ts` holds a real quote. */
export function Testimonials({
  locale,
  items = TESTIMONIALS,
}: {
  locale: SiteLocale
  items?: readonly Testimonial[]
}) {
  if (items.length === 0) {
    return null
  }

  return (
    <div className="mt-6 grid gap-4 border-t border-white/8 pt-6 md:grid-cols-2">
      {items.map((item) => (
        <figure key={`${item.name}-${item.quote}`}>
          <blockquote
            lang={item.quoteLocale}
            className="text-base leading-7 text-white/80"
          >
            <p>“{item.quote}”</p>
          </blockquote>
          <figcaption className="mt-2 text-sm text-white/64">
            <span className="font-semibold text-white">{item.name}</span>
            {" · "}
            {item.role[locale]}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
