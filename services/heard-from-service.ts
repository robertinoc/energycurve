import "server-only"

import { logWarn } from "@/lib/observability/logger"
import type { HeardFrom } from "@/lib/product/heard-from"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * The two writes behind «How did you find us?» (migration 0041), both scoped by
 * the profile and both conditional, so each happens once. Neither throws: the
 * question is never worth breaking an analysis over.
 */

/** Marks the question as shown. True only for the call that did it. */
export async function claimHeardFrom(profileId: string, now = new Date()): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .update({ heard_from_shown_at: now.toISOString() })
    .eq("id", profileId)
    .is("heard_from_shown_at", null)
    .select("id")

  if (error) {
    logWarn("heard_from.claim_failed", { profileId, reason: error.message })
    return false
  }

  return (data ?? []).length > 0
}

export async function answerHeardFrom(
  profileId: string,
  answer: HeardFrom,
  now = new Date()
): Promise<boolean> {
  const { data, error } = await getSupabaseAdminClient()
    .from("profiles")
    .update({ heard_from: answer, heard_from_answered_at: now.toISOString() })
    .eq("id", profileId)
    .is("heard_from_answered_at", null)
    .select("id")

  if (error) {
    logWarn("heard_from.answer_failed", { profileId, reason: error.message })
    return false
  }

  return (data ?? []).length > 0
}
