import "server-only"

import { getWorkOS } from "@workos-inc/authkit-nextjs"

import type {
  AcquisitionMeasurement,
  BackstageAcquisitionStatus,
} from "@/lib/backstage/acquisition"
import {
  buildBackstageUsers,
  computeUserKpis,
  courtesyWithSubscription,
  type BackstageFirstTouchInput,
  type BackstageUserKpis,
  type BackstageUserRow,
} from "@/lib/backstage/users"
import { getBackstageAdminEmails } from "@/lib/backstage/config"
import type { HeardFromRow } from "@/lib/backstage/heard-from"
import { summarizeInternal, type InternalSummary } from "@/lib/backstage/internal-accounts"
import { fetchBackstagePersonFacts } from "@/lib/backstage/posthog-reporting"
import { buildBrandedEmail } from "@/lib/email/build-email-html"
import {
  isEmailDeliveryConfigured,
  sendTransactionalEmail,
} from "@/lib/email/send-email"
import { logError, logInfo, logWarn } from "@/lib/observability/logger"
import { fetchAllRows } from "@/lib/supabase/paginate"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import { recordAdminAction } from "@/services/admin-audit-service"
import { sweepBillingPayloads } from "@/services/retention-service"
import { cancelSubscriptionNow } from "@/services/subscription-cancel-service"
import type { Profile } from "@/types/domain"

export interface BackstageUsersSnapshot {
  users: BackstageUserRow[]
  kpis: BackstageUserKpis
  /** Courtesy accounts that also have a live subscription: a count, no names. */
  courtesyWithSubscription: number
  acquisition: BackstageAcquisitionStatus
  /** PostHog had more people than one query brings: Country and Source are short. */
  personFactsTruncated: boolean
  /** Accounts matching the internal rule. Still counted everywhere. */
  internalAccounts: InternalSummary
  /** What people answered (0041). Null when the columns can't be read. */
  heardFrom: HeardFromRow[] | null
}

/** The one checkout event that marks a paid conversion. */
const CHECKOUT_COMPLETED = "checkout.session.completed"

function readError(error: unknown): string {
  return String((error as { message?: unknown })?.message ?? error)
}

/** PostgREST's "column does not exist": migration 0034 is not applied here. */
function isMissingColumn(error: unknown): boolean {
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown }

  return code === "42703" || /does not exist/i.test(String(message ?? ""))
}

/**
 * Names live in WorkOS, not in profiles — fetched live per listing, the way
 * StageLink's admin panel does it. Password signups carry no name, so this
 * is best-effort by design, and a WorkOS failure costs the column, not the
 * table.
 */
async function fetchWorkOSNames(): Promise<Map<string, string>> {
  const names = new Map<string, string>()

  try {
    const list = await getWorkOS().userManagement.listUsers({ limit: 100 })
    const workosUsers = await list.autoPagination()

    for (const user of workosUsers) {
      const name = [user.firstName, user.lastName]
        .filter(Boolean)
        .join(" ")
        .trim()

      if (name) {
        names.set(user.id, name)
      }
    }
  } catch (error) {
    logWarn("backstage.workos_names_unavailable", {
      reason: error instanceof Error ? error.message : "Unknown WorkOS error",
    })
  }

  return names
}

export async function getBackstageUsersSnapshot(): Promise<BackstageUsersSnapshot> {
  const supabase = getSupabaseAdminClient()

  // Person facts (geoip country + first-touch attribution) ride along in
  // the same Promise.all; fetchBackstagePersonFacts fails open to an empty
  // map, so PostHog being down or unconfigured costs columns, not the page.
  // Every read pages, ordered by id (lote 18 sweep). These are whole tables —
  // every user, every playlist, every analysis — and each used to be one
  // unranged select: past PostgREST's 1,000 rows the user table stopped
  // listing people and the per-user counts came out of whichever rows made the
  // first page, with nothing on screen saying so.
  const [
    profilesResult,
    playlistsResult,
    analysesResult,
    personFacts,
    names,
    touchesResult,
    paidResult,
    profileCount,
    recordedCount,
    heardResult,
  ] = await Promise.all([
      fetchAllRows((from, to) =>
        supabase
          .from("profiles")
          .select(
            "id, workos_user_id, email, created_at, updated_at, suspended_at, plan, plan_status, last_seen_at, last_seen_country"
          )
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabase
          .from("playlists")
          .select("id, user_id")
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabase
          .from("analyses")
          .select("id, user_id, created_at")
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchBackstagePersonFacts(),
      fetchWorkOSNames(),
      // Lote 20. Separate from the profiles read above on purpose: if
      // migration 0034 is missing, this one fails and the user list does not.
      fetchAllRows<BackstageFirstTouchInput & { id: string; first_touch_recorded_at: string | null }>(
        (from, to) =>
          supabase
            .from("profiles")
            .select(
              "id, first_touch_source, first_touch_medium, first_touch_landing, first_touch_recorded_at"
            )
            .order("id", { ascending: true })
            .range(from, to)
      ),
      // The first completed checkout per profile is the Free → Pro moment.
      // billing_events keeps id, type and processed_at past the payload sweep
      // (retention-service), which is all this needs.
      fetchAllRows((from, to) =>
        supabase
          .from("billing_events")
          .select("id, profile_id, processed_at")
          .eq("type", CHECKOUT_COMPLETED)
          .not("profile_id", "is", null)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .not("first_touch_recorded_at", "is", null),
      // Apart from the profiles read for the same reason as the first touch:
      // without migration 0041 this one fails and the user list does not.
      fetchAllRows<HeardFromRow>((from, to) =>
        supabase
          .from("profiles")
          .select("id, heard_from, heard_from_shown_at, heard_from_answered_at")
          .order("id", { ascending: true })
          .range(from, to)
      ),
    ])

  if (heardResult.error && !isMissingColumn(heardResult.error)) {
    logWarn("backstage.heard_from_unavailable", { reason: readError(heardResult.error) })
  }

  for (const [table, result] of [
    ["profiles", profilesResult],
    ["playlists", playlistsResult],
    ["analyses", analysesResult],
    ["profiles (first touch)", touchesResult],
    ["billing_events", paidResult],
  ] as const) {
    if (result.truncated) {
      // 50,000 rows of one table. Logged as an error: the panel's numbers
      // describe part of the product from here on.
      logError("backstage.table_truncated", new Error(`${table} hit the row ceiling`), {
        table,
        rows: result.rows.length,
      })
    }
  }

  if (profilesResult.error) {
    throw new Error("Unable to load profiles for the backstage panel.")
  }

  // Playlist/analysis counts are enrichment — an environment that hasn't
  // run a migration yet should still render the user list.
  if (playlistsResult.error) {
    logWarn("backstage.playlist_counts_unavailable", {
      reason: String((playlistsResult.error as { message?: unknown }).message ?? playlistsResult.error),
    })
  }

  if (analysesResult.error) {
    logWarn("backstage.analysis_counts_unavailable", {
      reason: String((analysesResult.error as { message?: unknown }).message ?? analysesResult.error),
    })
  }

  // A failed page returns the rows read before it. For the counts that would
  // be a plausible wrong number, so a failed read contributes nothing, as an
  // unranged failed select did before.
  // The courtesy list stays in this function: rows carry the category only.
  const courtesyList = process.env.COMP_PRO_PLUS_EMAILS
  const users = buildBackstageUsers(
    profilesResult.rows,
    playlistsResult.error ? [] : playlistsResult.rows,
    analysesResult.error ? [] : analysesResult.rows,
    personFacts.facts,
    names,
    acquisitionInputs(touchesResult, paidResult),
    new Date(),
    courtesyList
  )

  const measurement: AcquisitionMeasurement = touchesResult.error
    ? { available: false, since: null }
    : {
        available: true,
        since:
          touchesResult.rows
            .map((row) => row.first_touch_recorded_at)
            .filter((value): value is string => Boolean(value))
            .sort()[0] ?? null,
      }

  return {
    users,
    heardFrom: heardResult.error ? null : heardResult.rows,
    personFactsTruncated: personFacts.truncated,
    internalAccounts: summarizeInternal(
      users.map((user) => user.email),
      { adminEmails: getBackstageAdminEmails(), extra: process.env.BACKSTAGE_INTERNAL_EMAILS }
    ),
    kpis: computeUserKpis(users),
    courtesyWithSubscription: courtesyWithSubscription(profilesResult.rows, courtesyList),
    acquisition: {
      measurement,
      paidLogAvailable: !paidResult.error,
      counts: {
        profiles: profileCount.error ? null : (profileCount.count ?? null),
        recordedTouches:
          recordedCount.error || touchesResult.error ? null : (recordedCount.count ?? null),
      },
    },
  }
}

function acquisitionInputs(
  touchesResult: Awaited<
    ReturnType<
      typeof fetchAllRows<BackstageFirstTouchInput & { id: string; first_touch_recorded_at: string | null }>
    >
  >,
  paidResult: Awaited<
    ReturnType<typeof fetchAllRows<{ id: string; profile_id: string | null; processed_at: string }>>
  >
) {
  if (touchesResult.error) {
    // Expected until 0034 is applied; anything else is worth a warning too.
    logWarn(
      isMissingColumn(touchesResult.error)
        ? "backstage.first_touch_not_migrated"
        : "backstage.first_touch_unavailable",
      { reason: readError(touchesResult.error) }
    )
  }

  if (paidResult.error) {
    logWarn("backstage.paid_conversions_unavailable", { reason: readError(paidResult.error) })
  }

  // Same rule as the counts above: a failed read contributes nothing rather
  // than the pages it managed.
  const firstTouches = new Map(
    (touchesResult.error ? [] : touchesResult.rows).map((row) => [row.id, row])
  )
  const paidAt = new Map<string, string>()

  for (const row of paidResult.error ? [] : paidResult.rows) {
    const previous = paidAt.get(row.profile_id!)

    if (!previous || row.processed_at < previous) {
      paidAt.set(row.profile_id!, row.processed_at)
    }
  }

  return { firstTouches, paidAt }
}

export interface BackstageRecentAnalysis {
  id: string
  userId: string
  email: string
  setScore: number
  createdAt: string
}

const RECENT_ANALYSES_LIMIT = 6

/**
 * Latest analysis runs with the owner's email, for the Users-tab activity
 * feed. Two small queries instead of a PostgREST embed keeps the types
 * simple.
 */
export async function getRecentAnalyses(): Promise<BackstageRecentAnalysis[]> {
  const supabase = getSupabaseAdminClient()

  const { data: analyses, error } = await supabase
    .from("analyses")
    .select("id, user_id, set_score, created_at")
    .order("created_at", { ascending: false })
    .limit(RECENT_ANALYSES_LIMIT)

  if (error) {
    logWarn("backstage.recent_analyses_unavailable", { reason: error.message })
    return []
  }

  const rows = analyses ?? []

  if (rows.length === 0) {
    return []
  }

  const userIds = [...new Set(rows.map((row) => row.user_id))]
  const { data: profiles, error: profilesError } = await supabase
    .from("profiles")
    .select("id, email")
    .in("id", userIds)

  if (profilesError) {
    logWarn("backstage.recent_analyses_profiles_unavailable", {
      reason: profilesError.message,
    })
  }

  const emailById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile.email])
  )

  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    email: emailById.get(row.user_id) ?? "unknown",
    setScore: Number(row.set_score),
    createdAt: row.created_at,
  }))
}

async function getProfileById(profileId: string): Promise<Profile | null> {
  const supabase = getSupabaseAdminClient()

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", profileId)
    .maybeSingle()

  if (error) {
    throw new Error("Unable to load the requested profile.")
  }

  return data
}

/** Route-handler helper: resolve a profile id to its email (null = not found). */
export async function getBackstageProfileEmail(
  profileId: string
): Promise<string | null> {
  const profile = await getProfileById(profileId)

  return profile?.email ?? null
}

export async function setUserSuspension(
  profileId: string,
  suspended: boolean,
  actorEmail: string
): Promise<Profile> {
  const supabase = getSupabaseAdminClient()

  const { data, error } = await supabase
    .from("profiles")
    .update({ suspended_at: suspended ? new Date().toISOString() : null })
    .eq("id", profileId)
    .select()
    .single()

  if (error || !data) {
    throw new Error("Unable to update the suspension state.")
  }

  logInfo("backstage.user_suspension_changed", {
    profileId,
    email: data.email,
    suspended,
    actorEmail,
  })

  await recordAdminAction({
    actorEmail,
    action: suspended ? "user.suspended" : "user.unsuspended",
    targetProfileId: profileId,
    targetEmail: data.email,
  })

  return data
}

/**
 * Deletes the account everywhere. WorkOS first — if only the Supabase row
 * were removed, the person could still log in and the profile sync would
 * quietly recreate it. A WorkOS user that is already gone (404) is fine;
 * any other WorkOS failure aborts before touching the database.
 *
 * **Stripe, added 22/09/2026, and it was missing.** This function deleted the
 * WorkOS user and the profile row, and the profile row is where
 * `stripe_subscription_id` lives — so an active subscription kept renewing
 * against a customer with no account, and the person could not reach the billing
 * portal to stop it because they could no longer log in. It has been true of the
 * admin delete button since it shipped; self-serve deletion is what made it
 * matter, because it turns a rare admin action into something any subscriber can
 * do to themselves.
 *
 * The cancellation runs **before** the profile is deleted, and the ordering is
 * the whole point: after the delete, nothing knows the subscription id.
 */
export async function deleteUserEverywhere(
  profileId: string,
  actorEmail: string
): Promise<{ email: string }> {
  const profile = await getProfileById(profileId)

  if (!profile) {
    throw new Error("Profile not found.")
  }

  try {
    await getWorkOS().userManagement.deleteUser(profile.workos_user_id)
  } catch (error) {
    const status = (error as { status?: number }).status

    if (status === 404) {
      logWarn("backstage.workos_user_already_deleted", {
        profileId,
        workosUserId: profile.workos_user_id,
      })
    } else {
      logError("backstage.workos_delete_failed", error, {
        profileId,
        workosUserId: profile.workos_user_id,
      })
      throw new Error("Unable to delete the user in WorkOS.")
    }
  }

  // Before the profile row goes, because the row is the only place the
  // subscription id exists. Best effort: a Stripe outage must not block an
  // erasure request, and a failure here logs `billing.orphaned_subscription`,
  // which is the one thing in this path only a human can clean up.
  if (profile.stripe_subscription_id) {
    await cancelSubscriptionNow(profile.stripe_subscription_id)
  }

  const supabase = getSupabaseAdminClient()
  const { error } = await supabase.from("profiles").delete().eq("id", profileId)

  if (error) {
    throw new Error(
      "The WorkOS user was deleted but removing the profile failed. Retry to finish the cleanup."
    )
  }

  // The profile row is gone, which cascades to playlists, tracks, analyses,
  // versions, templates, taxonomies, collaborations and usage. `billing_events`
  // does **not** cascade — its FK is `on delete set null`, deliberately, because
  // the row is the webhook idempotency guarantee and deleting it would let a
  // redelivered Stripe event be processed as new.
  //
  // So the rows stay and their payloads go. Without this, deleting an account
  // left its complete Stripe events behind — name, email, billing address,
  // country — orphaned and indefinite, which is an erasure request answered
  // with "most of it".
  //
  // Best effort on purpose: the account is already deleted by this point, and
  // failing here would report a deletion that did happen as one that did not.
  // The daily sweep picks up anything this misses, since an orphaned payload is
  // exactly what it looks for.
  try {
    const swept = await sweepBillingPayloads()

    logInfo("backstage.billing_payloads_scrubbed", { profileId, ...swept })
  } catch (error) {
    logWarn("backstage.billing_scrub_deferred", {
      profileId,
      message: error instanceof Error ? error.message : String(error),
    })
  }

  // No `email` in this line, on purpose (17/12/2026). It used to carry the
  // deleted person's address, which left it in the runtime logs of an account
  // that had just been erased — the same reasoning as S-03, and the one
  // `account_deletion.requested` already followed. Who it was is in
  // `admin_audit_log` (below), which has a retention window; the log stream
  // does not need it to be useful.
  logInfo("backstage.user_deleted", {
    profileId,
    actorEmail,
  })

  // After the deletion, not before, and that ordering is the compromise rather
  // than the ideal. Writing first would mean an audit row for a deletion that
  // then failed halfway; writing after means a deletion that happened is briefly
  // unrecorded. Neither is free, and this direction at least never claims
  // something happened that didn't — `admin_audit.write_failed` covers the gap
  // loudly enough to notice.
  await recordAdminAction({
    actorEmail,
    action: "user.deleted",
    targetProfileId: profileId,
    targetEmail: profile.email,
    detail: { workosUserId: profile.workos_user_id },
  })

  return { email: profile.email }
}

export type BackstageMessageResult =
  | { sent: true }
  | { sent: false; reason: "not_configured" | "not_found" | "send_failed" }

/**
 * Admin-to-user service email from the Users table. Reply-to is the admin,
 * so an answer lands in their inbox, not at noreply@. Recorded in the audit
 * log like the other admin actions; the email body is NOT stored — the log
 * keeps who/when/subject, which is what an outreach trail needs.
 */
export async function sendBackstageMessage(
  profileId: string,
  subject: string,
  body: string,
  actorEmail: string
): Promise<BackstageMessageResult> {
  if (!isEmailDeliveryConfigured()) {
    return { sent: false, reason: "not_configured" }
  }

  const profile = await getProfileById(profileId)

  if (!profile) {
    return { sent: false, reason: "not_found" }
  }

  const paragraphs = body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  const { html, text } = buildBrandedEmail({
    preview: paragraphs[0] ?? subject,
    heading: subject,
    paragraphs,
    footnote:
      "You're receiving this one-off note because you have an EnergyCurve account. Just reply to reach us.",
  })

  const delivered = await sendTransactionalEmail({
    to: profile.email,
    subject,
    text,
    html,
    replyTo: actorEmail,
  })

  if (!delivered) {
    return { sent: false, reason: "send_failed" }
  }

  await recordAdminAction({
    action: "user.messaged",
    actorEmail,
    targetProfileId: profileId,
    targetEmail: profile.email,
    detail: { subject: subject.slice(0, 120) },
  })

  return { sent: true }
}
