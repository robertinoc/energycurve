import { AppModeMarker } from "@/components/pwa/app-mode-marker"
import { AnalyticsTracker } from "@/components/analytics/analytics-tracker"
import { FirstTouchCapture } from "@/components/analytics/first-touch"
import { ConsentRecordReport } from "@/components/privacy/consent-record"
import { TermTooltipDismiss } from "@/components/content/term-tooltip-dismiss"
import { brandFontVariables } from "@/components/layout/fonts"
import { ConsentBanner } from "@/components/privacy/consent-banner"
import type { SiteLocale } from "@/lib/content/site-copy"

// The non-latin subsets and the fallback faces; see ./fonts.ts.
import "./fonts/subsets.css"

/**
 * The `<html>` and `<body>` shell, shared by both root layouts.
 *
 * There are two root layouts — `app/(en)/layout.tsx` and `app/(es)/layout.tsx` —
 * and they exist for exactly one attribute: `lang`. A single root layout cannot
 * know which language the route below it renders in, so `/es` used to serve
 * `<html lang="en">` and correct it from an effect after hydration. That fixed
 * the value a screen reader announces and nothing else: the HTML a crawler,
 * a translator, or a browser's "translate this page" prompt reads is the one
 * that arrived from the server, and it said English on every Spanish page.
 *
 * Route groups do not appear in the URL, so `/`, `/pricing` and `/es/pricing`
 * are unchanged; only the file paths moved. Everything else about the shell —
 * fonts, body classes, the tracker, the consent banner — lives here so the two
 * layouts cannot drift into rendering different pages in different languages.
 */
export function SiteHtml({
  lang,
  children,
}: {
  lang: SiteLocale
  children: React.ReactNode
}) {
  return (
    <html
      lang={lang}
      className="h-full antialiased"
      style={brandFontVariables}
    >
      <body className="min-h-full bg-background text-foreground selection:bg-[#A24DE0]/30 selection:text-white">
        {/*
          No AuthProvider here on purpose: it mounts only under /dashboard and
          /backstage. See components/providers/auth-provider.tsx.
        */}
        {children}
        <AnalyticsTracker />
        {/*
          Where this visitor arrived from, kept only once analytics is
          accepted. Independent of the PostHog key: it is our own record, and
          the backstage reads it from the profile (lib/attribution).
        */}
        <FirstTouchCapture />
        {/*
          Below the tracker on purpose: the tracker no longer initialises
          anything until this banner has been answered, so the order reads the
          way the dependency runs.
        */}
        <ConsentBanner />
        {/*
          The server's record of a signed-in person's answer (migration 0039):
          account, date, answer, policy version. Nothing for signed-out pages.
        */}
        <ConsentRecordReport />
        {/* Escape for the glossary-term tooltips (WCAG 1.4.13, H-19). */}
        <TermTooltipDismiss />
        <AppModeMarker />
      </body>
    </html>
  )
}
