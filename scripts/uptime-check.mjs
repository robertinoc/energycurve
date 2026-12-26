#!/usr/bin/env node
/**
 * The downtime monitor. `.github/workflows/uptime.yml` runs it every 15 minutes.
 *
 *   node scripts/uptime-check.mjs               # check, and alert if it is down
 *   node scripts/uptime-check.mjs --test-alert  # send one mail marked as a test
 *
 * Down means two checks in a row failed, two minutes apart. One failure is a
 * cold start or a blip of the runner's network. `/api/health` runs a real query,
 * so it covers the app and the database together; it answers 503 when the
 * database does not.
 *
 * Exit code 1 when down, so the run is red. That red is also the memory: the
 * script reads the previous runs' conclusions to know whether this outage was
 * already announced. One mail when it starts, a second at the next run, then a
 * reminder about every six hours, not ninety-six a day.
 *
 * The repository is public and so are these logs. Nothing here prints a
 * recipient, a key, or the body of a mail-provider error (Resend quotes the
 * address back in some of them).
 *
 * Plain ESM with no dependencies: it runs with bare `node`, no `npm ci`.
 */
import { pathToFileURL } from "node:url"

export const HEALTH_URL = "https://energycurve.app/api/health"
/** The endpoint took up to 3.57 s in production (docs/qa/performance-baseline-2026-09.md). */
export const TIMEOUT_MS = 30_000
export const RECHECK_DELAY_MS = 120_000
/** 24 runs of 15 minutes: about six hours, longer when GitHub delays the schedule. */
export const REMINDER_EVERY = 24
export const MAIL_ENV = ["RESEND_API_KEY", "RESEND_FROM_EMAIL", "BACKSTAGE_ADMIN_EMAILS"]

const WORKFLOW_FILE = "uptime.yml"
const RUNBOOK_URL =
  "https://github.com/robertinoc/energycurve/blob/main/docs/runbooks/operations.md"

/** One request. Never throws: a failure is an answer here. */
export async function checkHealth({ fetchImpl = fetch, url = HEALTH_URL, timeoutMs = TIMEOUT_MS } = {}) {
  try {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "User-Agent": "energycurve-uptime", "Cache-Control": "no-cache" },
    })
    if (response.status === 200) return { ok: true, reason: "HTTP 200" }

    let database = ""
    try {
      const body = await response.json()
      if (body?.database === "unreachable" || body?.database === "not_configured") {
        database = `, base de datos: ${body.database}`
      }
    } catch {
      // A platform error page is HTML. The status already says it.
    }
    return { ok: false, reason: `HTTP ${response.status}${database}` }
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError"
    return {
      ok: false,
      reason: timedOut ? `sin respuesta en ${timeoutMs / 1000} s` : "no se pudo conectar",
    }
  }
}

/** How many of the latest runs, newest first, ended in failure without a break. */
export function failureStreak(conclusions) {
  const firstOther = conclusions.findIndex((conclusion) => conclusion !== "failure")
  return firstOther === -1 ? conclusions.length : firstOther
}

/**
 * `null` is "could not read the history": a repeated mail beats a missing one.
 *
 * The second run in a row mails too. The run before it may have gone red for
 * another reason (a checkout that failed, Resend not answering), and then this
 * is the first mail anyone gets instead of one six hours late.
 */
export function shouldAlert(previousFailures) {
  return (
    previousFailures === null ||
    previousFailures === 1 ||
    previousFailures % REMINDER_EVERY === 0
  )
}

/**
 * Consecutive failed runs before this one, or null when GitHub does not say.
 * Scheduled runs only: a manual test mail that fails is not an outage.
 */
export async function readPreviousFailures({ fetchImpl = fetch, env = process.env } = {}) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) return null
  try {
    const response = await fetchImpl(
      `https://api.github.com/repos/${env.GITHUB_REPOSITORY}/actions/workflows/${WORKFLOW_FILE}/runs?branch=main&event=schedule&status=completed&per_page=100`,
      {
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
        },
      }
    )
    if (!response.ok) return null
    const body = await response.json()
    if (!Array.isArray(body?.workflow_runs)) return null
    return failureStreak(body.workflow_runs.map((run) => run.conclusion))
  } catch {
    return null
  }
}

export function buildAlert({ reasons, previousFailures, now, runUrl, test = false }) {
  const reminder = !test && Boolean(previousFailures)
  const subject = test
    ? "[PRUEBA] EnergyCurve: así llega el aviso de caída"
    : reminder
      ? "EnergyCurve sigue sin responder"
      : "EnergyCurve no responde"

  const lines = test
    ? ["Esto es una prueba del monitor de caídas. No pasa nada en producción."]
    : [
        `${HEALTH_URL} falló dos veces seguidas, con dos minutos de diferencia.`,
        `Primer intento: ${reasons[0]}.`,
        `Segundo intento: ${reasons[1]}.`,
        ...(reminder
          ? [`Ya venía fallando en los ${previousFailures} chequeos anteriores.`]
          : []),
      ]

  return {
    subject,
    text: [
      ...lines,
      "",
      `Hora: ${now.toISOString().slice(0, 16).replace("T", " ")} UTC`,
      `Qué hacer: ${RUNBOOK_URL}`,
      ...(runUrl ? [`El chequeo: ${runUrl}`] : []),
    ].join("\n"),
  }
}

export function parseRecipients(value) {
  return [
    ...new Set(
      (value ?? "")
        .split(",")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean)
    ),
  ]
}

/** One mail per admin. Reports counts and HTTP statuses, never an address. */
export async function sendAlert(alert, { fetchImpl = fetch, env = process.env, log = console.log } = {}) {
  const missing = MAIL_ENV.filter((name) => !env[name]?.trim())
  if (missing.length > 0) {
    log(`::warning title=Sin mail de aviso::Falta el secret ${missing.join(", ")}. No se mandó nada.`)
    return false
  }

  const recipients = parseRecipients(env.BACKSTAGE_ADMIN_EMAILS)
  let sent = 0
  for (const to of recipients) {
    try {
      const response = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from: env.RESEND_FROM_EMAIL.trim(), to: [to], ...alert }),
      })
      if (response.ok) sent += 1
      else log(`::warning::Resend contestó HTTP ${response.status}.`)
    } catch {
      log("::warning::No se pudo conectar con Resend.")
    }
  }
  log(`Mails enviados: ${sent} de ${recipients.length}.`)
  return recipients.length > 0 && sent === recipients.length
}

/** Returns the exit code. */
export async function run({
  argv = [],
  env = process.env,
  fetchImpl = fetch,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = () => new Date(),
  log = console.log,
} = {}) {
  const runUrl =
    env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
      ? `https://github.com/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
      : null

  if (argv.includes("--test-alert")) {
    const alert = buildAlert({ reasons: [], previousFailures: 0, now: now(), runUrl, test: true })
    return (await sendAlert(alert, { fetchImpl, env, log })) ? 0 : 1
  }

  const first = await checkHealth({ fetchImpl })
  log(`Primer intento: ${first.reason}`)
  if (first.ok) return 0

  await sleep(RECHECK_DELAY_MS)
  const second = await checkHealth({ fetchImpl })
  log(`Segundo intento: ${second.reason}`)
  if (second.ok) return 0

  log("::error title=EnergyCurve no responde::/api/health falló dos veces seguidas.")
  const previousFailures = await readPreviousFailures({ fetchImpl, env })
  if (shouldAlert(previousFailures)) {
    const alert = buildAlert({
      reasons: [first.reason, second.reason],
      previousFailures,
      now: now(),
      runUrl,
    })
    await sendAlert(alert, { fetchImpl, env, log })
  } else {
    log(`Caída ya avisada (${previousFailures} chequeos fallidos antes de éste). No se repite el mail.`)
  }
  return 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await run({ argv: process.argv.slice(2) })
}
