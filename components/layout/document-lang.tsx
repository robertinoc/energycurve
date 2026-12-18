"use client"

import { useEffect } from "react"

import type { SiteLocale } from "@/lib/content/site-copy"
import { syncDocumentLang } from "@/lib/content/site-locale"

/**
 * `<html lang>` for a page whose language comes from the locale cookie rather
 * than from its URL. Renders nothing; see `syncDocumentLang` for why it exists
 * and why it lives on the client.
 */
export function DocumentLang({ locale }: { locale: SiteLocale }) {
  useEffect(() => syncDocumentLang(document.documentElement, locale), [locale])

  return null
}
