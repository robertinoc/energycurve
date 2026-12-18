import "server-only"

import { PAGE_LAST_MODIFIED } from "@/lib/content/page-metadata"
import type { ConsentDecision } from "@/lib/privacy/consent-record"
import { logError } from "@/lib/observability/logger"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * The server's proof of an analytics consent answer (decision of 17/12/2026,
 * PR 2 point 3; migration 0039).
 *
 * Minimal on purpose: the account, the date, the answer, and the policy
 * version. No IP address and no user agent, so the record cannot become a
 * second analytics trail. Only for signed-in people: the route refuses
 * without a session.
 */

/**
 * The version of the privacy policy an answer was given under: the date the
 * published policy last changed. From the same constant the page's metadata
 * uses, so it moves when the policy moves.
 */
export function currentPolicyVersion(): string {
  return PAGE_LAST_MODIFIED["/privacy"]
}

export type ConsentRecordOutcome = "recorded" | "not_migrated" | "failed"

export async function recordConsentDecision(
  profileId: string,
  decision: ConsentDecision
): Promise<ConsentRecordOutcome> {
  try {
    const { error } = await getSupabaseAdminClient()
      .from("analytics_consent_records")
      .insert({
        profile_id: profileId,
        decision,
        policy_version: currentPolicyVersion(),
      })

    if (!error) {
      return "recorded"
    }

    if (isMissingRelation(error)) {
      // Before 0039: nothing to write to. The banner already did its job in
      // the browser; this is the server's copy, and it starts with the table.
      return "not_migrated"
    }

    logError("privacy.consent_record_failed", error, { profileId })
    return "failed"
  } catch (error) {
    logError("privacy.consent_record_failed", error, { profileId })
    return "failed"
  }
}

/**
 * Postgres says 42P01 for a missing relation; PostgREST says PGRST205 when the
 * table isn't in its schema cache. Either way migration 0039 hasn't run here.
 */
export function isMissingRelation(error: { code?: unknown; message?: unknown }): boolean {
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    (/analytics_consent_records/.test(String(error.message ?? "")) &&
      /does not exist|could not find/i.test(String(error.message ?? "")))
  )
}
