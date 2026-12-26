import type { Metadata } from "next"

import { SiteHtml } from "@/components/layout/site-html"
import { VisitorNotFound } from "@/components/layout/visitor-not-found"
import { SITE_URL } from "@/lib/seo"
import "./globals.css"

/**
 * `metadataBase` is repeated here because this file is the one page in the app
 * with no root layout to inherit it from — without it Next resolves social
 * images against localhost and says so at build time.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Page not found | EnergyCurve",
}

/**
 * The 404 of last resort: a URL that matched no route, and the fallback Next
 * reaches for when a statically generated route calls `notFound()`.
 *
 * This is the one page that has to render its own `<html>`. A `notFound()`
 * inside a route normally resolves to the `not-found.tsx` in that route's tree
 * and inherits that tree's root layout; this file is reached when there is no
 * such tree, so Next renders it bare. Before it existed, that case fell through
 * to Next's built-in 404 — black on white, English only, nothing that says
 * EnergyCurve — which is exactly the regression the branded 404 was written to
 * fix, reintroduced by splitting the root layout in two.
 *
 * **Nothing here may read a cookie, a header, or the URL.** Next compiles this
 * file into every route of the app, so one `cookies()` call makes all of them
 * dynamic. This comment used to say so while the code below it read the cookie,
 * and until 26/12/2026 no public page was served from the CDN because of it.
 * tests/static-marketing.test.ts is the guard. So the HTML is English, the
 * unprefixed default and the site's `x-default`, and `VisitorNotFound` applies
 * the visitor's language in the browser.
 */
export default function GlobalNotFound() {
  return (
    <SiteHtml lang="en">
      <VisitorNotFound />
    </SiteHtml>
  )
}
