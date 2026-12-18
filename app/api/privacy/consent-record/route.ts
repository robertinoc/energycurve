import { withAuth } from "@workos-inc/authkit-nextjs"
import { NextResponse } from "next/server"

import { isTrustedOrigin } from "@/lib/http/trusted-origin"
import { logError, logInfo } from "@/lib/observability/logger"
import { isConsentDecision } from "@/lib/privacy/consent-record"
import { recordConsentDecision } from "@/services/consent-record-service"
import { getProfileByWorkOSUserId } from "@/services/profile-service"
import { consumeRateLimit } from "@/services/rate-limit-service"

export const dynamic = "force-dynamic"

/** `{"decision":"granted"}` is 22 bytes. Anything bigger is not one. */
const MAX_BODY_BYTES = 256

/**
 * Records a signed-in person's analytics answer (decision of 17/12/2026, PR 2
 * point 3). Called by `ConsentRecordReport` when the answer changes in the
 * page: the banner's accept or decline, or a later change of mind.
 *
 * Reads nothing from the request but the session and the answer: no IP
 * address and no user agent go into the record. Looks the profile up rather
 * than syncing it, so a consent answer never creates an account row. Without a
 * session it answers 401 and records nothing: there is no account to tie it to.
 *
 * Always 200 once the answer is valid, with what happened, because the
 * browser has nothing to do differently either way.
 */
export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 })
  }

  const { user } = await withAuth()

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const body = await request.text()

  if (body.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "too_large" }, { status: 413 })
  }

  let decision: unknown

  try {
    decision = (JSON.parse(body) as { decision?: unknown }).decision
  } catch {
    return NextResponse.json({ error: "invalid" }, { status: 400 })
  }

  if (!isConsentDecision(decision)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 })
  }

  try {
    const profile = await getProfileByWorkOSUserId(user.id)

    if (!profile) {
      return NextResponse.json({ outcome: "no_account" })
    }

    // A person clicking back and forth is fine; a loop is not. Twenty answers
    // an hour is far past anyone changing their mind.
    const rate = await consumeRateLimit({
      key: `consent-record:${profile.id}`,
      limit: 20,
      windowMs: 60 * 60_000,
    })

    if (!rate.allowed) {
      return NextResponse.json({ error: "rate_limited" }, { status: 429 })
    }

    const outcome = await recordConsentDecision(profile.id, decision)

    logInfo("privacy.consent_recorded", { profileId: profile.id, decision, outcome })

    return NextResponse.json({ outcome })
  } catch (error) {
    logError("privacy.consent_record_failed", error)

    return NextResponse.json({ error: "unavailable" }, { status: 503 })
  }
}
