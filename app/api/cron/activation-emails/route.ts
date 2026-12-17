import { NextResponse } from "next/server"

import { isActivationEmailsEnabled } from "@/lib/email/activation-emails"
import { logError } from "@/lib/observability/logger"
import { sendActivationReminders } from "@/services/activation-email-service"

export const dynamic = "force-dynamic"

/**
 * The daily activation-reminder pass.
 *
 * Same contract as the retention cron next door: Vercel Cron sends
 * `Authorization: Bearer $CRON_SECRET`, an unset `CRON_SECRET` answers 503 and
 * runs nothing, and the comparison does not exit early. The check is repeated
 * here rather than shared because the retention route's copy is pinned by
 * `tests/compliance-claims.test.ts`, and moving it would mean moving that test's
 * evidence too — not a change to slip into a mail feature.
 *
 * With `ACTIVATION_EMAILS_ENABLED` off — the default — an authorised call
 * answers 200 with `enabled: false` and does not touch the database. That is
 * deliberate: the schedule in `vercel.json` can ship now, and switching the
 * feature on is one environment variable rather than a deploy.
 *
 * Outside the `proxy.ts` matcher for the same reason as retention: cron has no
 * session.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET

  if (!secret) {
    return NextResponse.json(
      { error: "Activation emails cron is not configured." },
      { status: 503 }
    )
  }

  const provided = request.headers.get("authorization") ?? ""

  if (!safeEquals(provided, `Bearer ${secret}`)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  if (!isActivationEmailsEnabled()) {
    return NextResponse.json({ ok: true, enabled: false })
  }

  try {
    const result = await sendActivationReminders()

    return NextResponse.json({ ok: true, ...result })
  } catch (error) {
    logError("activation_email.run_failed", error)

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
