#!/usr/bin/env node
/**
 * Who would get a reactivation email, in numbers. It does not send any.
 *
 *   node --env-file=.env.local scripts/reactivation-emails.mjs --dry-run
 *
 * Prints how many accounts are in each group and language, how many are left
 * out and for which reason, and which filters it could not apply to this
 * database. **Counts only**: no address, name or id is printed, not even when a
 * query fails, because a database error can quote the row it failed on. It only
 * reads. The groups and the reasons are defined in one pure function,
 * `classifyForReactivation` in lib/email/reactivation-audience.ts.
 *
 * ## Without --dry-run it refuses
 *
 * With `REACTIVATION_EMAILS_ENABLED` unset it says the flag is off. With it set
 * it says there is no sending code, which is true: none of the conditions for
 * sending exists yet (docs/proposals/mail-reactivacion.md), and code that can
 * mail every dormant account is safer unwritten than switched off.
 */

import "./register-ts.mjs"

import { createClient } from "@supabase/supabase-js"

import { DEV_REF, PRODUCTION_REF } from "./seed-scale.mjs"

const { isReactivationEmailsEnabled } = await import("../lib/email/reactivation-emails.ts")
const {
  ACTIVATION_REMINDER_CLAIM,
  EXCLUSION_REASONS,
  REACTIVATION_CLAIM,
  REACTIVATION_GROUPS,
  REACTIVATION_INACTIVE_DAYS,
  REACTIVATION_MIN_ACCOUNT_AGE_DAYS,
  countReactivation,
} = await import("../lib/email/reactivation-audience.ts")
const { isBackstageAdmin } = await import("../lib/backstage/config.ts")
const { isComplimentaryProPlus } = await import("../lib/product/plans.ts")
const { fetchAllRows } = await import("../lib/supabase/paginate.ts")

/** Proposed in docs/proposals/mail-reactivacion.md, not a migration yet. */
const OPT_OUT_COLUMN = "lifecycle_emails_opted_out_at"

/** Postgres and PostgREST, saying a column is not there. */
const MISSING_COLUMN = new Set(["42703", "PGRST204"])

const PROFILE_COLUMNS =
  "id, email, created_at, plan, plan_status, preferred_locale, last_seen_at, suspended_at, deletion_requested_at"

const GROUP_LABEL = {
  never_created: "never created anything",
  analysed_and_left: "analysed and did not come back",
}

const REASON_LABEL = {
  suspended: "suspended",
  deletion_pending: "asked for the account to be deleted",
  opted_out: "opted out of these emails",
  privacy_objection: "filed an objection from Account",
  privacy_request_open: "has a privacy request waiting for an answer",
  admin: "backstage admin",
  complimentary: "courtesy PRO+ account",
  test_address: "test address",
  paying: "paying, or with a payment failing",
  already_sent: "already got a reactivation email",
  promised_no_more: 'got the activation reminder ("the only reminder we send")',
  recent_signup: `signed up less than ${REACTIVATION_MIN_ACCOUNT_AGE_DAYS} days ago`,
  neither_group: "has a set and never analysed it (neither group)",
  still_active: `analysed, and active in the last ${REACTIVATION_INACTIVE_DAYS} days`,
  last_visit_unknown: "analysed, last visit unknown (no visit on record)",
}

/** An error whose message this file wrote, so it is safe to print. */
class SafeError extends Error {}

function projectName(url) {
  const { hostname } = new URL(url)
  const ref = hostname.split(".")[0]

  if (hostname === "127.0.0.1" || hostname === "localhost") return "local"
  if (ref === DEV_REF) return `dev (${ref})`
  if (ref === PRODUCTION_REF) return `PRODUCTION (${ref})`
  return `unknown (${ref})`
}

/** Every row, or an error that names the table and the code and nothing else. */
async function readAll(table, query) {
  const { rows, truncated, error } = await fetchAllRows((from, to) =>
    query().order("id", { ascending: true }).range(from, to)
  )

  if (error) {
    const code = /^[A-Z0-9]{1,12}$/.test(error.code ?? "") ? error.code : "no code"
    throw Object.assign(new SafeError(`Could not read ${table} (${code}).`), { code })
  }

  if (truncated) {
    throw new SafeError(`${table} has more rows than this reads. A partial count would look whole.`)
  }

  return rows
}

async function readProfiles(db) {
  const select = (columns) => readAll("profiles", () => db.from("profiles").select(columns))

  try {
    return { profiles: await select(`${PROFILE_COLUMNS}, ${OPT_OUT_COLUMN}`), hasOptOut: true }
  } catch (error) {
    if (!MISSING_COLUMN.has(error.code)) throw error
    // Only the opt-out column may be missing: if it is another one, this fails.
    return { profiles: await select(PROFILE_COLUMNS), hasOptOut: false }
  }
}

async function readAccounts(db) {
  const { profiles, hasOptOut } = await readProfiles(db)
  const playlists = await readAll("playlists", () => db.from("playlists").select("id, user_id"))
  const analyses = await readAll("analyses", () =>
    db.from("analyses").select("id, user_id, created_at")
  )
  const requests = await readAll("privacy_requests", () =>
    db.from("privacy_requests").select("id, profile_id, kind, status")
  )
  const claims = await readAll("feature_usage", () =>
    db
      .from("feature_usage")
      .select("id, profile_id, capability")
      .in("capability", [ACTIVATION_REMINDER_CLAIM, REACTIVATION_CLAIM])
  )

  const countBy = (rows) => {
    const counts = new Map()
    for (const row of rows) counts.set(row.user_id, (counts.get(row.user_id) ?? 0) + 1)
    return counts
  }
  const idsWhere = (rows, test) =>
    new Set(rows.filter(test).map((row) => row.profile_id))

  const playlistCounts = countBy(playlists)
  const analysisCounts = countBy(analyses)
  const lastAnalysis = new Map()

  for (const row of analyses) {
    const previous = lastAnalysis.get(row.user_id)
    if (!previous || new Date(row.created_at) > new Date(previous)) {
      lastAnalysis.set(row.user_id, row.created_at)
    }
  }

  const objected = idsWhere(requests, (row) => row.kind === "object")
  const waiting = idsWhere(requests, (row) => row.status === "open")
  const reminded = idsWhere(claims, (row) => row.capability === ACTIVATION_REMINDER_CLAIM)
  const reactivated = idsWhere(claims, (row) => row.capability === REACTIVATION_CLAIM)

  const accounts = profiles.map((row) => ({
    email: row.email,
    createdAt: row.created_at,
    plan: row.plan,
    planStatus: row.plan_status,
    preferredLocale: row.preferred_locale,
    lastSeenAt: row.last_seen_at,
    suspendedAt: row.suspended_at,
    deletionRequestedAt: row.deletion_requested_at,
    optedOutAt: row[OPT_OUT_COLUMN] ?? null,
    hasObjection: objected.has(row.id),
    hasOpenPrivacyRequest: waiting.has(row.id),
    isAdmin: isBackstageAdmin(row.email),
    isComplimentary: isComplimentaryProPlus(row.email, process.env.COMP_PRO_PLUS_EMAILS),
    gotActivationReminder: reminded.has(row.id),
    gotReactivation: reactivated.has(row.id),
    playlistCount: playlistCounts.get(row.id) ?? 0,
    analysisCount: analysisCounts.get(row.id) ?? 0,
    lastAnalysisAt: lastAnalysis.get(row.id) ?? null,
  }))

  return { accounts, hasOptOut }
}

function print(counts, hasOptOut) {
  const row = (label, ...cells) =>
    console.log(`  ${label.padEnd(32)}${cells.map((cell) => String(cell).padStart(7)).join("")}`)

  console.log(`Accounts read: ${counts.accounts}\n`)
  console.log("Would receive it, if it could be sent:")
  row("", "EN", "ES", "total")

  for (const group of REACTIVATION_GROUPS) {
    const { en, es } = counts.recipients[group]
    row(GROUP_LABEL[group], en, es, en + es)
  }

  console.log(`  Of those, never chose a language and count as EN: ${counts.localeUnset}\n`)
  console.log("Left out, one reason each (the first that applies):")

  for (const reason of EXCLUSION_REASONS) {
    console.log(`  ${String(counts.excluded[reason]).padStart(6)}  ${REASON_LABEL[reason]}`)
  }

  console.log("\nFilters this run could NOT apply:")

  if (!hasOptOut) {
    console.log(`  - Opt-outs: profiles.${OPT_OUT_COLUMN} does not exist in this database.`)
  }

  console.log("  - Replies asking for no more emails: nothing stores them.")
  console.log("  - Unverified addresses: only WorkOS knows, and this does not ask it.")

  if (!process.env.COMP_PRO_PLUS_EMAILS) {
    console.log("  - Courtesy accounts: COMP_PRO_PLUS_EMAILS is not set here, so any of them is counted above.")
  }

  if (!process.env.BACKSTAGE_ADMIN_EMAILS) {
    console.log("  - Admins: BACKSTAGE_ADMIN_EMAILS is not set here; only the fallback owner is left out.")
  }

  console.log(
    "\nNobody has consented to marketing email: the product never asks. The only\n" +
      "stored consent is about analytics, and it is not used here."
  )
}

async function dryRun() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new SafeError(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set (they live in .env.local)."
    )
  }

  console.log("Reactivation emails, dry run: counts only, nothing is sent.")
  console.log(`Project: ${projectName(url)}`)

  const db = createClient(url, key, { auth: { persistSession: false } })
  const { accounts, hasOptOut } = await readAccounts(db)

  print(countReactivation(accounts), hasOptOut)
}

const args = process.argv.slice(2)

try {
  if (args.length === 1 && args[0] === "--dry-run") {
    await dryRun()
  } else if (args.length > 0) {
    throw new SafeError("The only option is --dry-run. Nothing was read or sent.")
  } else if (!isReactivationEmailsEnabled()) {
    throw new SafeError(
      'REACTIVATION_EMAILS_ENABLED is not "true": nothing was read or sent. Use --dry-run to count.'
    )
  } else {
    throw new SafeError(
      "The flag is on, but this script has no sending code: nothing was read or sent.\n" +
        "What has to exist first: docs/proposals/mail-reactivacion.md. Use --dry-run to count."
    )
  }
} catch (error) {
  // Anything not written here may quote a row or a URL, so only its type shows.
  console.error(error instanceof SafeError ? error.message : `Failed (${error?.name ?? "error"}).`)
  process.exitCode = 1
}
