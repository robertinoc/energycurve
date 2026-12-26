import type { Metadata } from "next"

import { VisitorNotFound } from "@/components/layout/visitor-not-found"

/**
 * Without this the page inherited the root layout's title, so every dead link
 * produced a tab reading "EnergyCurve — DJ Set Energy Analysis & Track Order":
 * a 404 announcing itself as the marketing homepage, in the browser tab, in
 * history, and in anything that reads a title off a shared URL.
 *
 * No `robots` here on purpose. Next already emits `<meta name="robots"
 * content="noindex">` for a not-found render, and the root layout emits
 * `index, follow` after it — two contradictory directives on the same page.
 * Harmless in practice (the 404 status is what search engines act on, and the
 * more restrictive directive wins when they conflict), and adding a third would
 * not make it less confusing. Recorded in docs/qa/ux-edge-cases.md instead.
 */
export const metadata: Metadata = { title: "Page not found" }

/**
 * 404 for the English tree: a glossary term, a guide or a comparison that isn't
 * there.
 *
 * **Nothing here may read a cookie, a header, or the URL.** Next compiles this
 * file into every route under `(en)`, so a single `cookies()` call, reached or
 * not, takes the whole English site out of static rendering. That is what
 * happened until 26/12/2026: every marketing page was rendered in Virginia on
 * every visit. tests/static-marketing.test.ts is the guard. The visitor's
 * language is applied in the browser instead; see `VisitorNotFound`.
 */
export default function NotFound() {
  return <VisitorNotFound />
}
