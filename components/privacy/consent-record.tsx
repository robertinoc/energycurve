"use client"

import { useEffect } from "react"

import { CONSENT_CHANGE_EVENT, readConsent } from "@/lib/privacy/consent"
import {
  decisionFromEvent,
  type ConsentDecision,
} from "@/lib/privacy/consent-record"

/**
 * Sends one answer to the server's record. Fire and forget, with `keepalive`
 * so an answer given just before leaving the page still arrives. Signed out,
 * the server answers 401 and keeps nothing, which is the rule: the record is
 * for signed-in people only.
 */
export async function sendConsentRecord(
  decision: ConsentDecision,
  send: typeof fetch = fetch
): Promise<"sent" | "failed"> {
  try {
    await send("/api/privacy/consent-record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
      keepalive: true,
    })

    return "sent"
  } catch {
    return "failed"
  }
}

/**
 * Mounted once in the root layout. Renders nothing.
 *
 * Listens to the consent-change event rather than watching the consent value:
 * the event fires only when somebody answers (`writeConsent`, `clearConsent`),
 * while the value also "changes" on every page load, from the server's
 * "unset" to whatever the browser stored. Recording that would be recording a
 * page view, not a decision.
 */
export function ConsentRecordReport() {
  useEffect(() => {
    const onChange = (event: Event) => {
      const decision = decisionFromEvent(
        (event as CustomEvent<unknown>).detail,
        readConsent()
      )

      if (decision) {
        void sendConsentRecord(decision)
      }
    }

    window.addEventListener(CONSENT_CHANGE_EVENT, onChange)

    return () => window.removeEventListener(CONSENT_CHANGE_EVENT, onChange)
  }, [])

  return null
}
