import "server-only"

import { after } from "next/server"

import { toSiteLocale } from "@/lib/analysis-locale"
import {
  ACTIVATION_REMINDER_AFTER_DAYS,
  ACTIVATION_REMINDER_WINDOW_DAYS,
  WELCOME_WINDOW_HOURS,
  buildActivationReminderEmail,
  buildWelcomeEmail,
  isActivationEmailsEnabled,
} from "@/lib/email/activation-emails"
import {
  isEmailDeliveryConfigured,
  sendTransactionalEmail,
} from "@/lib/email/send-email"
import { logError, logInfo, logWarn } from "@/lib/observability/logger"
import { SITE_URL } from "@/lib/seo"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import type { Profile } from "@/types/domain"

/**
 * Sending the two activation emails — and making sure each goes out at most
 * once per person.
 *
 * **How "at most once" is recorded, without a migration.** Each email claims a
 * row in `feature_usage` through `consume_feature_quota` with a limit of 1: the
 * first call inserts `used = 1` and returns 1, every later call hits the
 * `where used < limit` guard and returns nothing. That is the same atomic
 * insert-or-refuse the monthly AI quota already relies on, so two logins in the
 * same second, or two cron runs that overlap, cannot both win.
 *
 * The row uses a fixed `period_start` ({@link ONCE_PERIOD}) rather than the
 * current month, which turns "once a month" into "once ever". The capability
 * keys are prefixed `lifecycle_email.` so they can never collide with a real
 * capability from the registry. The rows cascade with the profile, and they
 * travel in the data export, which is what a record of "we emailed you" should
 * do.
 *
 * **The claim comes before the send, on purpose.** If Resend fails after the
 * claim, that person gets nothing rather than a retry — the trade is "never two"
 * over "always one", because a duplicate is the failure a recipient notices and
 * a missing nudge is not.
 *
 * Nothing in this file throws. The welcome runs after a login, the reminder
 * inside a cron; neither should turn a mail server's bad minute into an error.
 */

/** The fixed period that makes a `feature_usage` row mean "once ever". */
export const ONCE_PERIOD = "2000-01-01"

export const WELCOME_CLAIM = "lifecycle_email.welcome"
export const REMINDER_CLAIM = "lifecycle_email.activation_reminder"

/** Upper bound per cron run. Signups are a handful a day; this is a fuse. */
export const REMINDER_BATCH_LIMIT = 200

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Claims the one send of `claim` for this profile. True only for the caller
 * that won; false when it was already claimed or the database said no — a
 * failed claim never sends, since "unknown" must not become "maybe twice".
 */
async function claimOnce(profileId: string, claim: string): Promise<boolean> {
  const supabase = getSupabaseAdminClient()

  const { data, error } = await supabase.rpc("consume_feature_quota", {
    p_profile_id: profileId,
    p_capability: claim,
    p_period_start: ONCE_PERIOD,
    p_limit: 1,
  })

  if (error) {
    logError("activation_email.claim_failed", error, { profileId, claim })
    return false
  }

  return data === 1
}

export type WelcomeOutcome =
  | "disabled"
  | "not_configured"
  | "not_new"
  | "suspended"
  | "already_sent"
  | "sent"
  | "failed"

/**
 * Sends the welcome to a profile that was created in the last
 * {@link WELCOME_WINDOW_HOURS} hours, once.
 *
 * Called from both doors into an account — the password flow and the OAuth
 * callback — with the profile they just synced. Being called on every login is
 * fine: the window check is in memory, so a returning user costs nothing, and
 * the claim makes a second login inside the window a no-op.
 */
export async function sendWelcomeEmailIfNew(
  profile: Pick<
    Profile,
    "id" | "email" | "created_at" | "preferred_locale" | "suspended_at"
  >,
  now: Date = new Date()
): Promise<WelcomeOutcome> {
  try {
    if (!isActivationEmailsEnabled()) {
      return "disabled"
    }

    if (!isEmailDeliveryConfigured()) {
      return "not_configured"
    }

    const createdAt = new Date(profile.created_at).getTime()

    if (
      Number.isNaN(createdAt) ||
      now.getTime() - createdAt > WELCOME_WINDOW_HOURS * 60 * 60 * 1000
    ) {
      return "not_new"
    }

    if (profile.suspended_at) {
      return "suspended"
    }

    if (!(await claimOnce(profile.id, WELCOME_CLAIM))) {
      return "already_sent"
    }

    const content = buildWelcomeEmail({
      appUrl: SITE_URL,
      locale: toSiteLocale(profile.preferred_locale ?? undefined),
    })

    const delivered = await sendTransactionalEmail({
      to: profile.email,
      subject: content.subject,
      text: content.text,
      html: content.html,
    })

    logInfo("activation_email.welcome", { profileId: profile.id, delivered })

    return delivered ? "sent" : "failed"
  } catch (error) {
    logError("activation_email.welcome_failed", error, { profileId: profile.id })
    return "failed"
  }
}

/**
 * Schedules {@link sendWelcomeEmailIfNew} to run after the response, so a new
 * account never waits on Resend to reach its dashboard.
 *
 * With the flag off nothing is scheduled at all. `after()` throws outside a
 * request scope; that is caught and logged rather than allowed to break the
 * login that called this.
 */
export function scheduleWelcomeEmail(
  profile: Parameters<typeof sendWelcomeEmailIfNew>[0]
): void {
  if (!isActivationEmailsEnabled()) {
    return
  }

  try {
    after(() => sendWelcomeEmailIfNew(profile))
  } catch (error) {
    logError("activation_email.welcome_schedule_failed", error, {
      profileId: profile.id,
    })
  }
}

export interface ReminderRunResult {
  enabled: boolean
  /** Accounts in the signup window, before the "has a set" filter. */
  candidates: number
  /** Of those, how many still had no set. */
  withoutSets: number
  sent: number
  alreadySent: number
  failed: number
}

const EMPTY_RUN: Omit<ReminderRunResult, "enabled"> = {
  candidates: 0,
  withoutSets: 0,
  sent: 0,
  alreadySent: 0,
  failed: 0,
}

/**
 * The daily reminder pass: every account created between
 * {@link ACTIVATION_REMINDER_AFTER_DAYS} and that plus
 * {@link ACTIVATION_REMINDER_WINDOW_DAYS} days ago, not suspended, not pending
 * deletion, with no playlist of its own — one email each, ever.
 *
 * With the flag off this returns before touching the database, so the cron that
 * calls it is free to run every day while the feature is dark.
 *
 * Throws only for the candidate query itself, which the cron route reports as a
 * failed run; a failure for one person is counted and the loop goes on.
 */
export async function sendActivationReminders(
  now: Date = new Date()
): Promise<ReminderRunResult> {
  if (!isActivationEmailsEnabled()) {
    return { enabled: false, ...EMPTY_RUN }
  }

  if (!isEmailDeliveryConfigured()) {
    logWarn("activation_email.reminder_not_configured", {})
    return { enabled: true, ...EMPTY_RUN }
  }

  const supabase = getSupabaseAdminClient()
  const createdUntil = new Date(
    now.getTime() - ACTIVATION_REMINDER_AFTER_DAYS * DAY_MS
  ).toISOString()
  const createdSince = new Date(
    now.getTime() -
      (ACTIVATION_REMINDER_AFTER_DAYS + ACTIVATION_REMINDER_WINDOW_DAYS) * DAY_MS
  ).toISOString()

  const { data: candidates, error } = await supabase
    .from("profiles")
    .select("id, email, preferred_locale")
    .gte("created_at", createdSince)
    .lte("created_at", createdUntil)
    .is("suspended_at", null)
    .is("deletion_requested_at", null)
    .order("created_at", { ascending: true })
    .limit(REMINDER_BATCH_LIMIT)

  if (error) {
    throw new Error("Unable to list activation reminder candidates.")
  }

  const rows = candidates ?? []

  if (rows.length === 0) {
    return { enabled: true, ...EMPTY_RUN }
  }

  const { data: owned, error: playlistsError } = await supabase
    .from("playlists")
    .select("user_id")
    .in(
      "user_id",
      rows.map((row) => row.id)
    )

  if (playlistsError) {
    // Without this answer every candidate looks set-less, and mailing people
    // who did import would be the wrong email. Refuse the whole run instead.
    throw new Error("Unable to read playlists for activation reminders.")
  }

  const hasSet = new Set((owned ?? []).map((row) => row.user_id))
  const withoutSets = rows.filter((row) => !hasSet.has(row.id))

  const result: ReminderRunResult = {
    enabled: true,
    ...EMPTY_RUN,
    candidates: rows.length,
    withoutSets: withoutSets.length,
  }

  // One at a time: Resend's default rate limit is a couple of requests a
  // second, and the volume here is a handful of people a day.
  for (const row of withoutSets) {
    try {
      if (!(await claimOnce(row.id, REMINDER_CLAIM))) {
        result.alreadySent += 1
        continue
      }

      const content = buildActivationReminderEmail({
        appUrl: SITE_URL,
        locale: toSiteLocale(row.preferred_locale ?? undefined),
      })

      const delivered = await sendTransactionalEmail({
        to: row.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
      })

      if (delivered) {
        result.sent += 1
      } else {
        result.failed += 1
      }
    } catch (error) {
      logError("activation_email.reminder_failed", error, { profileId: row.id })
      result.failed += 1
    }
  }

  logInfo("activation_email.reminders", { ...result })

  return result
}
