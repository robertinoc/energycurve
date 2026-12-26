import type { Metadata } from "next"

import { DocumentLang } from "@/components/layout/document-lang"
import { NotFoundContent } from "@/components/layout/not-found-content"
import { getRequestLocale } from "@/lib/server-locale"

export const metadata: Metadata = { title: "Page not found" }

/**
 * 404 for a share link whose signature no longer verifies, or whose set is gone.
 *
 * Reads the visitor's language on the server, because an English URL is not an
 * English-only audience: `/c/[token]` is a link a DJ sends to a client.
 *
 * **It may, and `app/(en)/not-found.tsx` may not.** Next compiles a `not-found`
 * into every route under it, so one `cookies()` call there makes all of them
 * render per request. Everything under `/c` already does.
 */
export default async function SharedCurveNotFound() {
  const locale = await getRequestLocale()

  return (
    <>
      <DocumentLang locale={locale} />
      <NotFoundContent locale={locale} />
    </>
  )
}
