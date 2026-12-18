import type { SiteLocale } from "@/lib/content/site-copy"

/**
 * The name of the logo link at the top of a page: what a screen reader says
 * when it lands on it (banco B0212.3).
 *
 * Without it the link is named by what is inside — the mark's own label and
 * the wordmark, «EnergyCurve mark ENERGYCURVE» — which is English on a Spanish
 * page and says nothing about where the link goes. Four pages had it written
 * by hand in English and only `PageShell` had the Spanish one.
 *
 * Its own module, not `site-copy.ts`: the headers that use it are client
 * components, and importing a value from the site copy would ship all of it to
 * the browser.
 */
export const LOGO_HOME_LABEL: Readonly<Record<SiteLocale, string>> = {
  en: "EnergyCurve home",
  es: "EnergyCurve, inicio",
}
