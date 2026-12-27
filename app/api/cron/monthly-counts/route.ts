import { NextResponse } from "next/server"

import { logError } from "@/lib/observability/logger"
import { keepMonthlyPlanCounts } from "@/services/monthly-plan-counts-service"

export const dynamic = "force-dynamic"

/**
 * Keeps this month's paying and gifted counts for the backstage Year pages.
 *
 * It runs every day at the end of the UTC day and rewrites the month's row, so
 * the last run of the month is the one that stays. Daily and not «on the 31st»
 * because Vercel's delivery is best effort and never retried: one missed run
 * would lose the month for good, which is what this exists to prevent.
 *
 * Same contract as the two crons next door (see retention): no `CRON_SECRET`
 * means refuse. The answer carries no number.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET

  if (!secret) {
    return NextResponse.json(
      { error: "Monthly counts cron is not configured." },
      { status: 503 }
    )
  }

  const provided = request.headers.get("authorization") ?? ""

  if (!safeEquals(provided, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  try {
    const { month } = await keepMonthlyPlanCounts()

    return NextResponse.json({ ok: true, month })
  } catch (error) {
    logError("monthly_counts.failed", error)

    return NextResponse.json({ error: "run_failed" }, { status: 500 })
  }
}

/** Constant-time-ish comparison that does not leak length through early exit. */
function safeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false
  }

  let mismatch = 0

  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }

  return mismatch === 0
}
