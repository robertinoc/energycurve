import type { ConsentState } from "@/lib/privacy/consent"

/**
 * The answer the server keeps a record of (migration 0039): accepted or
 * declined. "Change my choice" clears the answer and is not one; the answer
 * that follows it is.
 */
export type ConsentDecision = "granted" | "denied"

export function isConsentDecision(value: unknown): value is ConsentDecision {
  return value === "granted" || value === "denied"
}

/**
 * The decision to record for one consent-change event, or null when the event
 * is not an answer.
 *
 * `detail` is what the person clicked; `reported` is what the browser reports
 * right after. They differ under Do Not Track or Global Privacy Control, where
 * a "yes" still reads as "no" and nothing is collected. The record follows
 * what is actually in force, so it never says "accepted" for a browser where
 * analytics stays off.
 */
export function decisionFromEvent(
  detail: unknown,
  reported: ConsentState
): ConsentDecision | null {
  if (!isConsentDecision(detail)) {
    return null
  }

  return reported === "granted" ? "granted" : "denied"
}
