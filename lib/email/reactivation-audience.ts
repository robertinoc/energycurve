/**
 * Who a reactivation email would go to, and why everybody else is left out.
 *
 * Pure: takes what the database knows about one account and answers one thing.
 * An account is in at most one group, and an account in none has exactly one
 * reason, so the counts `scripts/reactivation-emails.mjs` prints always add up
 * to the number of accounts read.
 */

import { toSiteLocale } from "@/lib/analysis-locale"
import { ACTIVE_WINDOW_DAYS } from "@/lib/backstage/users"
import type { SiteLocale } from "@/lib/content/site-copy"
import {
  ACTIVATION_REMINDER_AFTER_DAYS,
  ACTIVATION_REMINDER_WINDOW_DAYS,
} from "@/lib/email/activation-emails"

const DAY_MS = 24 * 60 * 60 * 1000

export const REACTIVATION_GROUPS = ["never_created", "analysed_and_left"] as const

export type ReactivationGroup = (typeof REACTIVATION_GROUPS)[number]

/**
 * Days without a visit before "did not come back" is said about anybody.
 *
 * The backstage's own number: past it, that panel already calls an account
 * inactive. Reused rather than chosen again so the email and the panel cannot
 * disagree about who left.
 */
export const REACTIVATION_INACTIVE_DAYS = ACTIVE_WINDOW_DAYS

/** While the welcome or the activation reminder can still reach an account. */
export const REACTIVATION_MIN_ACCOUNT_AGE_DAYS =
  ACTIVATION_REMINDER_AFTER_DAYS + ACTIVATION_REMINDER_WINDOW_DAYS

/**
 * The `feature_usage` marks that matter here. The first is written today by
 * `services/activation-email-service.ts` (server-only, so its constant cannot be
 * imported by a script; a test pins the two together). The second is what a
 * future sender has to claim: one for both groups, because nobody should get
 * both emails.
 */
export const ACTIVATION_REMINDER_CLAIM = "lifecycle_email.activation_reminder"
export const REACTIVATION_CLAIM = "lifecycle_email.reactivation"

export interface ReactivationAccount {
  email: string
  createdAt: string
  plan: string
  planStatus: string | null
  preferredLocale: string | null
  /** Null = never observed since migration 0033, which is not "gone". */
  lastSeenAt: string | null
  suspendedAt: string | null
  deletionRequestedAt: string | null
  /** Null when not opted out, and also while there is no column to hold it. */
  optedOutAt: string | null
  /** Filed an objection (Art. 21) from Account, whatever its status now. */
  hasObjection: boolean
  /** Any other privacy request still waiting for an answer. */
  hasOpenPrivacyRequest: boolean
  isAdmin: boolean
  isComplimentary: boolean
  gotActivationReminder: boolean
  gotReactivation: boolean
  playlistCount: number
  analysisCount: number
  lastAnalysisAt: string | null
}

/** In the order they are checked: the first that applies is the one counted. */
export const EXCLUSION_REASONS = [
  "suspended",
  "deletion_pending",
  "opted_out",
  "privacy_objection",
  "privacy_request_open",
  "admin",
  "complimentary",
  "test_address",
  "paying",
  "already_sent",
  "promised_no_more",
  "recent_signup",
  "neither_group",
  "still_active",
  "last_visit_unknown",
] as const

export type ExclusionReason = (typeof EXCLUSION_REASONS)[number]

export type ReactivationVerdict =
  | { group: ReactivationGroup; locale: SiteLocale; reason: null }
  | { group: null; reason: ExclusionReason }

/**
 * Throwaway and generated accounts. The same rule `scripts/verify-deletion.mjs`
 * uses to refuse a real person's address, here to leave the fake ones out; a
 * test keeps the two from drifting.
 */
export function isTestAddress(email: string): boolean {
  const address = email.trim().toLowerCase()

  return (
    address.endsWith("@example.com") ||
    address.includes("+e2e") ||
    address.includes("+test") ||
    /^e2e-/.test(address)
  )
}

const daysSince = (iso: string, now: Date): number =>
  (now.getTime() - new Date(iso).getTime()) / DAY_MS

function exclude(reason: ExclusionReason): ReactivationVerdict {
  return { group: null, reason }
}

/**
 * The two groups:
 *
 * - `never_created`: no playlist and no analysis. The backstage's "never used".
 * - `analysed_and_left`: at least one analysis on a set that is still there, and
 *   no sign of the person for {@link REACTIVATION_INACTIVE_DAYS} days. A sign is
 *   an observed visit or an analysis. Without any observed visit the answer is
 *   "unknown" and they are not a recipient: "you did not come back" is not
 *   something to assume about anybody.
 *
 * Paying accounts are left out, including one whose payment is failing: they are
 * already hearing from us about the subscription, and the email talks about the
 * free product. Somebody who cancelled is free again and is judged as such.
 */
export function classifyForReactivation(
  account: ReactivationAccount,
  now: Date = new Date()
): ReactivationVerdict {
  if (account.suspendedAt) return exclude("suspended")
  if (account.deletionRequestedAt) return exclude("deletion_pending")
  if (account.optedOutAt) return exclude("opted_out")
  if (account.hasObjection) return exclude("privacy_objection")
  if (account.hasOpenPrivacyRequest) return exclude("privacy_request_open")
  if (account.isAdmin) return exclude("admin")
  if (account.isComplimentary) return exclude("complimentary")
  if (isTestAddress(account.email)) return exclude("test_address")
  if (account.plan !== "free" && account.planStatus !== "canceled") {
    return exclude("paying")
  }
  if (account.gotReactivation) return exclude("already_sent")
  // That email says "This is the only reminder we send". A second one would
  // make the sentence false for exactly the people who read it.
  if (account.gotActivationReminder) return exclude("promised_no_more")
  // Written as "not at least", so an unreadable date excludes too.
  if (!(daysSince(account.createdAt, now) >= REACTIVATION_MIN_ACCOUNT_AGE_DAYS)) {
    return exclude("recent_signup")
  }

  const locale = toSiteLocale(account.preferredLocale ?? undefined)

  if (account.playlistCount === 0 && account.analysisCount === 0) {
    return { group: "never_created", locale, reason: null }
  }

  if (account.playlistCount === 0 || account.analysisCount === 0) {
    return exclude("neither_group")
  }

  const seenRecently = [account.lastSeenAt, account.lastAnalysisAt].some(
    (at) => at !== null && daysSince(at, now) < REACTIVATION_INACTIVE_DAYS
  )

  if (seenRecently) return exclude("still_active")
  if (account.lastSeenAt === null) return exclude("last_visit_unknown")

  return { group: "analysed_and_left", locale, reason: null }
}

export interface ReactivationCounts {
  accounts: number
  recipients: Record<ReactivationGroup, Record<SiteLocale, number>>
  /** Recipients counted as English only because they never chose a language. */
  localeUnset: number
  excluded: Record<ExclusionReason, number>
}

/** Counts only: nothing that identifies an account survives this function. */
export function countReactivation(
  accounts: ReactivationAccount[],
  now: Date = new Date()
): ReactivationCounts {
  const counts: ReactivationCounts = {
    accounts: accounts.length,
    recipients: {
      never_created: { en: 0, es: 0 },
      analysed_and_left: { en: 0, es: 0 },
    },
    localeUnset: 0,
    excluded: Object.fromEntries(
      EXCLUSION_REASONS.map((reason) => [reason, 0])
    ) as Record<ExclusionReason, number>,
  }

  for (const account of accounts) {
    const verdict = classifyForReactivation(account, now)

    if (verdict.group === null) {
      counts.excluded[verdict.reason] += 1
      continue
    }

    counts.recipients[verdict.group][verdict.locale] += 1

    if (account.preferredLocale === null) counts.localeUnset += 1
  }

  return counts
}
