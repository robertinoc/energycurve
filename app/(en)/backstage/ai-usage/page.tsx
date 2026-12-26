import type { Metadata } from "next"

import { requireBackstageSession } from "@/lib/backstage/guard"
import { getAiUsageReport } from "@/services/ai-usage-service"

import { AiUsagePanel } from "../AiUsagePanel"

export const metadata: Metadata = {
  title: "AI usage",
}

/**
 * How much smart ordering is used, by month and by plan, and by whom.
 *
 * Admin-only like every backstage page: `requireBackstageSession()` is the
 * first thing it does — an anonymous visitor goes to /login, a signed-in DJ who
 * isn't on BACKSTAGE_ADMIN_EMAILS goes to /dashboard. The read below never runs
 * for either of them.
 *
 * It does not answer "what does a PRO+ cost": nothing records tokens, and
 * nothing records who ordered on PRO+. The panel says so; the proposal that
 * would make it answerable is docs/proposals/costo-por-cuenta-ia.md.
 */
export default async function BackstageAiUsagePage() {
  await requireBackstageSession()

  const report = await getAiUsageReport()

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-bold">AI usage</h1>
        <p className="max-w-3xl text-sm text-ec-text-dim">
          Smart orderings made by the AI, per month and per plan, and the capped
          accounts that use them most. Every number says whether it is exact, a
          floor, or something the data can&apos;t tell.
        </p>
      </div>

      <AiUsagePanel report={report} />
    </div>
  )
}
