"use client"

import { useSyncExternalStore } from "react"

import { DocumentLang } from "@/components/layout/document-lang"
import { NotFoundContent } from "@/components/layout/not-found-content"
import { ANALYSIS_LOCALE_COOKIE, toSiteLocale } from "@/lib/analysis-locale"
import type { SiteLocale } from "@/lib/content/site-copy"

function readLocaleCookie(): SiteLocale {
  const entry = document.cookie
    .split("; ")
    .find((pair) => pair.startsWith(`${ANALYSIS_LOCALE_COOKIE}=`))

  return toSiteLocale(entry?.slice(ANALYSIS_LOCALE_COOKIE.length + 1))
}

const never = () => () => {}

/**
 * The 404 body in the language the visitor chose, without asking the server.
 *
 * English in the HTML, then the remembered language once the page is running.
 * The server can't read the cookie here without making every page around it
 * dynamic, and a 404 that settles on Spanish a moment later is the cheaper side
 * of that trade.
 */
export function VisitorNotFound() {
  const locale = useSyncExternalStore<SiteLocale>(never, readLocaleCookie, () => "en")

  return (
    <>
      <DocumentLang locale={locale} />
      <NotFoundContent locale={locale} />
    </>
  )
}
