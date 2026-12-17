import "server-only"

import { getWorkOS } from "@workos-inc/authkit-nextjs"

import { toSiteLocale } from "@/lib/analysis-locale"
import {
  DEFAULT_KEY_NOTATION,
  isKeyNotation,
  type KeyNotation,
} from "@/lib/music/camelot"
import { logError, logInfo } from "@/lib/observability/logger"
import type { SiteLocale } from "@/lib/content/site-copy"
import { getSupabaseAdminClient } from "@/lib/supabase/server"
import type { Profile, WorkOSUserIdentity } from "@/types/domain"

export async function syncProfileFromWorkOSUser(
  user: WorkOSUserIdentity
): Promise<Profile> {
  const supabase = getSupabaseAdminClient()

  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        workos_user_id: user.id,
        email: user.email,
      },
      {
        onConflict: "workos_user_id",
      }
    )
    .select()
    .single()

  if (error || !data) {
    throw new Error("Unable to synchronize the authenticated profile.")
  }

  return data
}

/**
 * The same write as `syncProfileFromWorkOSUser`, but it also says whether this
 * call created the profile: the only reliable sign, at the OAuth callback, that
 * a sign-in was in fact a signup. WorkOS does not distinguish them there, and
 * `created_at` is a guess with a clock in it.
 *
 * Insert-or-nothing first, so of two callbacks racing for the same new user only
 * one gets the row back and counts as the signup. When the row already exists,
 * the email is refreshed exactly as the plain upsert does.
 *
 * Used by the OAuth callback only (17/12/2026). The password flows know they
 * are a signup because the signup form is what calls them, and keep the plain
 * function, which a dozen test files mock by name.
 */
export async function syncProfileFromWorkOSUserWithCreation(
  user: WorkOSUserIdentity
): Promise<{ profile: Profile; created: boolean }> {
  const supabase = getSupabaseAdminClient()

  const { data: inserted, error: insertError } = await supabase
    .from("profiles")
    .upsert(
      {
        workos_user_id: user.id,
        email: user.email,
      },
      {
        onConflict: "workos_user_id",
        ignoreDuplicates: true,
      }
    )
    .select()

  if (insertError) {
    throw new Error("Unable to synchronize the authenticated profile.")
  }

  if (inserted && inserted.length > 0) {
    return { profile: inserted[0], created: true }
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({ email: user.email })
    .eq("workos_user_id", user.id)
    .select()
    .single()

  if (error || !data) {
    throw new Error("Unable to synchronize the authenticated profile.")
  }

  return { profile: data, created: false }
}

export async function getProfileByWorkOSUserId(
  workosUserId: string
): Promise<Profile | null> {
  const supabase = getSupabaseAdminClient()

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("workos_user_id", workosUserId)
    .maybeSingle()

  if (error) {
    throw new Error("Unable to load the profile for this account.")
  }

  return data
}

/**
 * Records the language a user picked, so anything sent *to* them later can be
 * in it.
 *
 * Written only when they actually choose — never inferred from a request — and
 * failures are swallowed. Losing the preference costs an email in the wrong
 * language; letting the write fail loudly would cost the user their language
 * toggle, which is the worse trade.
 */
export async function updatePreferredLocale(
  profileId: string,
  locale: SiteLocale
): Promise<void> {
  const supabase = getSupabaseAdminClient()

  const { error } = await supabase
    .from("profiles")
    .update({ preferred_locale: locale })
    .eq("id", profileId)

  if (error) {
    logError("profile.locale_update_failed", error, { profileId })
  }
}

/**
 * The language to send this person things in.
 *
 * Falls back to English when they never chose, which is also what the UI does
 * for them — so the email matches the product they actually saw rather than a
 * guess about who they are.
 */
export async function getProfileLocale(
  profileId: string
): Promise<SiteLocale> {
  const supabase = getSupabaseAdminClient()

  const { data } = await supabase
    .from("profiles")
    .select("preferred_locale")
    .eq("id", profileId)
    .maybeSingle()

  return toSiteLocale(data?.preferred_locale ?? undefined)
}

/**
 * The language for someone identified only by email — the password-reset case,
 * where by definition there is no session.
 *
 * An unknown address resolves to English rather than erroring, which is also
 * the only safe answer: behaving differently for known and unknown emails would
 * turn a reset form into a way to probe which accounts exist.
 */
export async function getLocaleByEmail(email: string): Promise<SiteLocale> {
  const supabase = getSupabaseAdminClient()

  const { data } = await supabase
    .from("profiles")
    .select("preferred_locale")
    .eq("email", email.toLowerCase())
    .maybeSingle()

  return toSiteLocale(data?.preferred_locale ?? undefined)
}

/**
 * Which key notation this DJ reads.
 *
 * A display preference, written only when they pick one from the tracklist
 * header. Failures are swallowed for the same reason `updatePreferredLocale`
 * swallows its own: the switcher's job is to change what the column shows, and
 * making it look broken because a write failed is the worse outcome. Their
 * choice already took effect on screen before this ran.
 */
export async function updateKeyNotation(
  profileId: string,
  notation: KeyNotation
): Promise<void> {
  const supabase = getSupabaseAdminClient()

  const { error } = await supabase
    .from("profiles")
    .update({ key_notation: notation })
    .eq("id", profileId)

  if (error) {
    logError("profile.key_notation_update_failed", error, { profileId })
  }
}

/**
 * The notation to render keys in for this DJ.
 *
 * Camelot when they never chose, which is what the product showed before the
 * preference existed — so nobody's tracklist changes underneath them on the
 * day this ships.
 */
export async function getProfileKeyNotation(
  profileId: string
): Promise<KeyNotation> {
  const supabase = getSupabaseAdminClient()

  const { data } = await supabase
    .from("profiles")
    .select("key_notation")
    .eq("id", profileId)
    .maybeSingle()

  return isKeyNotation(data?.key_notation) ? data.key_notation : DEFAULT_KEY_NOTATION
}

/**
 * Rectification (GDPR Art. 16), for the one field a user can actually be wrong
 * about.
 *
 * The name lives **only in WorkOS** — `profiles` stores `workos_user_id` and
 * `email` and nothing else, so there is no row to update here and no migration
 * to write. What changes is the identity record, and the next
 * `syncProfileFromWorkOSUser` picks it up for free.
 *
 * Email is deliberately NOT rectifiable through this, and the reason is not
 * effort. Changing the account email in WorkOS changes the login identity, may
 * require re-verification, and — per the comment in migration 0023 —
 * `set_collaborators` is keyed by address, so it silently drops every set
 * someone shared with you. Shipping that behind a text input would break
 * something a DJ relies on without saying so. It needs a product decision and a
 * confirmation screen, not a save button.
 */
export async function updateDisplayName(
  workosUserId: string,
  firstName: string | null,
  lastName: string | null
): Promise<void> {
  await getWorkOS().userManagement.updateUser({
    userId: workosUserId,
    firstName: firstName ?? "",
    lastName: lastName ?? "",
  })

  logInfo("profile.name_rectified", { workosUserId })
}

/** Presence writes are throttled: one per profile per half hour is plenty. */
const PRESENCE_THROTTLE_MS = 30 * 60 * 1000

/**
 * Records that this profile is using the app right now, and from where.
 * StageLink's recordLastSeen pattern: skip the write while the last one is
 * fresh, EXCEPT when this request would teach us a country we don't have or
 * a change of country — and never erase a known country on a request that
 * carries none. Callers treat failures as non-fatal (presence is telemetry,
 * not product state).
 */
export async function recordProfilePresence(
  profile: Profile,
  countryCode: string | null
): Promise<void> {
  const now = Date.now()
  const lastSeenMs = profile.last_seen_at
    ? new Date(profile.last_seen_at).getTime()
    : null
  const fresh =
    lastSeenMs !== null && now - lastSeenMs < PRESENCE_THROTTLE_MS
  const learnsCountry =
    countryCode !== null && countryCode !== profile.last_seen_country

  if (fresh && !learnsCountry) {
    return
  }

  const supabase = getSupabaseAdminClient()
  const { error } = await supabase
    .from("profiles")
    .update({
      last_seen_at: new Date(now).toISOString(),
      ...(countryCode !== null ? { last_seen_country: countryCode } : {}),
    })
    .eq("id", profile.id)

  if (error) {
    throw new Error("Unable to record profile presence.")
  }
}
