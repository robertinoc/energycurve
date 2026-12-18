"use client"

import { useEffect, useRef } from "react"

import { touchFromVisit, type FirstTouch } from "@/lib/attribution/first-touch"
import {
  forgetFirstTouch,
  markFirstTouchSent,
  readStoredFirstTouch,
  rememberFirstTouch,
} from "@/lib/attribution/first-touch-store"
import { analyticsAllowed, type ConsentState } from "@/lib/privacy/consent"
import { useConsent } from "@/lib/privacy/use-consent"

/**
 * The page load this document started from, read once.
 *
 * Module state on purpose: App Router navigations do not reload the document,
 * so the URL and referrer of the *first* load are the arrival, and every later
 * route change is somebody already here. Kept in memory only — nothing is
 * written until consent says so — which is what lets a visitor who accepts on
 * the page they landed on still be counted by that landing.
 */
let documentTouch: FirstTouch | null | undefined

function arrival(): FirstTouch | null {
  if (documentTouch === undefined) {
    documentTouch = touchFromVisit({
      href: window.location.href,
      referrer: document.referrer,
      at: new Date(),
    })
  }

  return documentTouch
}

/** Test seam. Module state outlives a test file otherwise. */
export function __resetFirstTouchForTests(): void {
  documentTouch = undefined
}

/**
 * What the capture does on each consent answer: keep the arrival on "granted",
 * remove anything stored on anything else. Exported so both branches can be
 * tested without a DOM.
 */
export function syncFirstTouchWithConsent(consent: ConsentState): void {
  if (analyticsAllowed(consent)) {
    rememberFirstTouch(arrival())
  } else {
    forgetFirstTouch()
  }
}

/**
 * Sends the waiting touch once; the server decides whether it belongs to a new
 * profile. Any answer from the server counts as delivered — a 400 is a touch
 * that will never be valid, and retrying it on every visit would be a request
 * per page for nothing. A network failure, a 401 or a 5xx keeps it for the next
 * visit.
 */
export async function reportFirstTouch(
  consent: ConsentState,
  send: typeof fetch = fetch
): Promise<"skipped" | "delivered" | "kept"> {
  if (!analyticsAllowed(consent)) {
    return "skipped"
  }

  const touch = readStoredFirstTouch()

  if (!touch) {
    return "skipped"
  }

  try {
    const response = await send("/api/attribution/first-touch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(touch),
      keepalive: true,
    })

    if (response.status < 500 && response.status !== 401) {
      markFirstTouchSent()

      return "delivered"
    }
  } catch {
    // Offline or blocked: try again on the next dashboard visit.
  }

  return "kept"
}

/**
 * True only when analytics consent goes from allowed to not allowed in this
 * page: the moment somebody withdraws. Not on a first answer of "no", not on
 * the "unset" a page starts with, and not on a refusal that was already there —
 * none of those can have stored anything on a profile.
 */
export function isConsentWithdrawal(
  previous: ConsentState | null,
  next: ConsentState
): boolean {
  return (
    previous !== null && analyticsAllowed(previous) && !analyticsAllowed(next)
  )
}

/**
 * Asks the server to erase the first touch already on the profile (decision of
 * 17/12/2026, pendientes row 30). Fire and forget, with `keepalive` so a
 * withdrawal made just before closing the tab still arrives. Without a session
 * the server answers 401 and nothing happens, which is correct: there is no
 * profile to clean from a signed-out page.
 */
export async function requestFirstTouchErasure(
  send: typeof fetch = fetch
): Promise<"sent" | "failed"> {
  try {
    await send("/api/attribution/first-touch", {
      method: "DELETE",
      keepalive: true,
    })

    return "sent"
  } catch {
    return "failed"
  }
}

/**
 * Mounted once in the root layout, beside the analytics tracker. Renders
 * nothing. Stores the arrival when — and only when — analytics is granted, and
 * removes anything stored the moment it is not. On a withdrawal it also asks
 * the server to erase what the profile already holds.
 */
export function FirstTouchCapture() {
  const consent = useConsent()
  const previous = useRef<ConsentState | null>(null)

  useEffect(() => {
    syncFirstTouchWithConsent(consent)

    if (isConsentWithdrawal(previous.current, consent)) {
      void requestFirstTouchErasure()
    }

    previous.current = consent
  }, [consent])

  return null
}

/**
 * Mounted on the dashboard. No cleanup that cancels the send: once the server
 * has answered, the touch is delivered whether or not this is still mounted. A
 * second send (Strict Mode runs effects twice in dev) is harmless — the server
 * keeps the first write and ignores the rest.
 */
export function FirstTouchReport() {
  const consent = useConsent()

  useEffect(() => {
    void reportFirstTouch(consent)
  }, [consent])

  return null
}
