import "server-only"

import { after } from "next/server"

import { getBackstageAdminEmails } from "@/lib/backstage/config"
import {
  isStructuralReason,
  STRUCTURAL_REASON_COPY,
  type StructuralReason,
} from "@/lib/backstage/smart-order-health"
import { buildBrandedEmail } from "@/lib/email/build-email-html"
import {
  isEmailDeliveryConfigured,
  sendTransactionalEmail,
} from "@/lib/email/send-email"
import { logError, logInfo, logWarn } from "@/lib/observability/logger"
import { SITE_URL } from "@/lib/seo"
import type { SmartOrderFallbackReason } from "@/lib/smart-order/stream"
import { consumeRateLimit } from "@/services/rate-limit-service"
import { countRecentFallbacks } from "@/services/smart-order-run-service"

/**
 * A mail to the admin when smart ordering falls back for a reason that retrying
 * won't fix.
 *
 * The backstage panel already says so (`SmartOrderHealthPanel`), but a panel is
 * read when somebody opens it, and smart ordering ran on the heuristic for
 * seventy-six days — the Anthropic account had no credit (see
 * `lib/smart-order/classify-failure.ts`) — with nothing but a log line
 * recording it. This is the push half.
 *
 * What it carries, and only that: the reason, the environment, when it
 * happened, how many orderings fell back for the same reason in the last 24 h,
 * and links to the panel and the runbook. Nothing about the person whose order
 * fell back — not their email, not their profile id, not a track title. The
 * entry point takes the reason and nothing else, so there is no way to pass it
 * more by mistake.
 *
 * ## At most one per day per reason, across every instance
 *
 * The latch is a row in `rate_limit_buckets` (migration 0029), claimed through
 * the same `consume_rate_limit` RPC the endpoint limiters use: limit 1, a
 * window of one UTC day, key `alert:smart_order:<environment>:<reason>`.
 * Postgres serialises the claim on the primary key, so two instances failing
 * at the same moment cannot both win it. No new table, no migration.
 *
 * It fails **closed**: if the claim can't be written, no mail. Failing open
 * would turn a database blip into a mail per ordering, and the database being
 * unreachable is already loud on its own (`rate_limit.unavailable`).
 *
 * The trade, stated: the slot is claimed before the send, so a Resend failure
 * loses that day's mail. `email.send_failed` still reaches the error stream,
 * and the panel still shows the outage; tomorrow's ordering tries again.
 */

/** One UTC day: the window the latch is aligned to. */
export const SMART_ORDER_ALERT_WINDOW_MS = 24 * 60 * 60 * 1000

/** Where the panel that shows the outage lives. */
export const SMART_ORDER_ALERT_PANEL_URL = `${SITE_URL}/backstage`

/** What to do about each reason, beyond the one-line action in the mail. */
export const SMART_ORDER_ALERT_RUNBOOK_URL =
  "https://github.com/robertinoc/energycurve/blob/main/docs/security/alerting.md#alerta-por-mail-de-la-ordenaci%C3%B3n-inteligente"

export function smartOrderAlertKey(
  environment: string,
  reason: StructuralReason
): string {
  return `alert:smart_order:${environment}:${reason}`
}

/**
 * The deployment this runs in, or null when it isn't one.
 *
 * Local runs never alert, on purpose: a checkout without `ANTHROPIC_API_KEY`
 * answers `not_configured` to every smart ordering, and the e2e suite runs a
 * production build locally — `NODE_ENV` would say "production" there. Vercel
 * sets `VERCEL_ENV` only on a real deployment.
 */
function deploymentEnvironment(): string | null {
  const value = process.env.VERCEL_ENV?.trim()
  return value ? value : null
}

function formatUtc(at: Date): string {
  return `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`
}

/**
 * The mail, built from the alert's facts and nothing else. Pure, so the test
 * can read every byte that would leave.
 */
export function buildSmartOrderAlertEmail(alert: {
  reason: StructuralReason
  environment: string
  at: Date
  /** Fallbacks for this reason in the last 24 h, this one included. Null: unreadable. */
  count: number | null
}): { subject: string; text: string; html: string } {
  const copy = STRUCTURAL_REASON_COPY[alert.reason]
  const subject = `[EnergyCurve · ${alert.environment}] ${copy.title}`

  const countLine =
    alert.count === null
      ? "How many orderings fell back for this reason couldn't be read just now — the panel has the history."
      : `${alert.count} smart ${alert.count === 1 ? "ordering" : "orderings"} fell back for this reason in the last 24 hours, this one included.`

  const paragraphs = [
    `Reason: ${alert.reason}. First seen today at ${formatUtc(alert.at)}, on ${alert.environment}.`,
    countLine,
    `What to do: ${copy.action}`,
    "Until it's fixed, every smart ordering runs on the heuristic. DJs still get an order — that's why nobody reports it.",
  ]

  if (alert.environment !== "production") {
    paragraphs.push(
      "This came from a non-production deployment. The panel below reads production's runs, so it may not show it."
    )
  }

  const { html, text } = buildBrandedEmail({
    preview: copy.title,
    heading: copy.title,
    paragraphs,
    button: { label: "Open the backstage panel", url: SMART_ORDER_ALERT_PANEL_URL },
    footnote: `At most one of these per reason per day (UTC). Runbook: ${SMART_ORDER_ALERT_RUNBOOK_URL}`,
  })

  return { subject, text, html }
}

export type SmartOrderAlertOutcome =
  | "sent"
  | "not_structural"
  | "not_deployed"
  | "email_not_configured"
  /** Today's slot was already taken — or couldn't be checked, which reads the same. */
  | "not_claimed"
  | "send_failed"

/**
 * Claims today's slot for this reason and, if it got it, mails the admins.
 * Awaitable for tests; the route goes through `alertOnStructuralFallback`.
 */
export async function sendSmartOrderAlert(
  reason: SmartOrderFallbackReason | null,
  at: Date = new Date()
): Promise<SmartOrderAlertOutcome> {
  if (!isStructuralReason(reason)) {
    return "not_structural"
  }

  const environment = deploymentEnvironment()

  if (!environment) {
    return "not_deployed"
  }

  // Before the claim: a deployment without Resend must not spend the day's
  // slot on a mail it can't send.
  if (!isEmailDeliveryConfigured()) {
    logWarn("smart_order.alert_skipped", { reason, environment, cause: "email_not_configured" })
    return "email_not_configured"
  }

  const claim = await consumeRateLimit({
    key: smartOrderAlertKey(environment, reason),
    limit: 1,
    windowMs: SMART_ORDER_ALERT_WINDOW_MS,
    now: at.getTime(),
    onUnavailable: "deny",
  })

  if (!claim.allowed) {
    return "not_claimed"
  }

  const count = await countRecentFallbacks(
    reason,
    new Date(at.getTime() - SMART_ORDER_ALERT_WINDOW_MS)
  )
  const email = buildSmartOrderAlertEmail({ reason, environment, at, count })

  // The backstage allowlist is who can act on the panel the mail points to.
  const recipients = getBackstageAdminEmails()
  let delivered = 0

  for (const to of recipients) {
    if (await sendTransactionalEmail({ to, ...email })) {
      delivered += 1
    }
  }

  // Counts, not addresses: the log has no business holding the admin list.
  logInfo("smart_order.alert_sent", {
    reason,
    environment,
    count,
    recipients: recipients.length,
    delivered,
  })

  return delivered > 0 ? "sent" : "send_failed"
}

/**
 * Fire-and-forget from the route. Returns at once and never throws: the DJ's
 * order is already decided, and an alert must not delay it or turn it into an
 * error.
 *
 * `after()` rather than a bare promise: the work runs once the response has
 * finished streaming, and on serverless it keeps the function alive until the
 * mail is out instead of being frozen mid-send. Outside a request scope (tests,
 * scripts) `after` throws, and the task runs as a plain detached promise.
 */
export function alertOnStructuralFallback(
  reason: SmartOrderFallbackReason | null | undefined
): void {
  if (!isStructuralReason(reason ?? null)) {
    return
  }

  const at = new Date()
  const task = async () => {
    try {
      await sendSmartOrderAlert(reason ?? null, at)
    } catch (error) {
      logError("smart_order.alert_failed", error, { reason })
    }
  }

  try {
    after(task)
  } catch {
    void task()
  }
}
