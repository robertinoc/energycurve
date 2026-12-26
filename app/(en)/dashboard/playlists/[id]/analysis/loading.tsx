import { cookies } from "next/headers"
import { Loader2 } from "lucide-react"

import { ANALYSIS_LOCALE_COOKIE, toSiteLocale } from "@/lib/analysis-locale"
import { ANALYSIS_UI } from "@/lib/content/analysis-copy"

/** A first import lands here by itself, so the wait has to say what it is. */
export default async function AnalysisLoading() {
  const locale = toSiteLocale((await cookies()).get(ANALYSIS_LOCALE_COOKIE)?.value)

  return (
    <div
      role="status"
      className="mx-auto flex w-full max-w-7xl flex-col items-center gap-3 px-6 py-24"
    >
      <Loader2 aria-hidden className="size-6 animate-spin text-ec-cyan motion-reduce:animate-none" />
      <p className="text-sm text-white/70">{ANALYSIS_UI.working[locale]}</p>
    </div>
  )
}
