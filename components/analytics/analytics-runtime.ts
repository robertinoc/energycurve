import type { PostHog } from "posthog-js"

import { stripClientIp } from "@/lib/analytics/posthog-privacy"
import { analyticsAllowed, readConsent, type ConsentState } from "@/lib/privacy/consent"

/**
 * The one place that decides whether PostHog is running.
 *
 * Extracted from `analytics-tracker.tsx` by the F1 compliance check, which asked
 * a question the component could not answer: when someone who said yes changes
 * their mind, does that reach the vendor?
 *
 * It did not. `ensureInitialized()` began with `if (initialized) return
 * initialized`, so after one accepted session it answered **yes forever**,
 * without re-reading consent. Pageview capture happened to be safe because it
 * checked `analyticsAllowed(consent)` separately — but `AnalyticsIdentify`
 * checked only `ensureInitialized()`, so a withdrawn visitor landing on an
 * authenticated page still sent `identify(profileId)` to PostHog. And nothing
 * ever called `opt_out_capturing` or `reset`, so the SDK kept its cookies, its
 * timers and the distinct id attached to a person who had withdrawn.
 *
 * Art. 7(3) asks that withdrawing be as easy as giving. It was — one click. What
 * it was not is effective.
 *
 * **The SDK is downloaded by a yes, not by a visit** (26/12/2026). It used to be
 * a static import, so its 69 kB reached every visitor on every page, including
 * the ones who never answered. That made the landing heavier for nothing, and
 * made "loads only after you accept", which the subprocessors page says, true of
 * its cookies and requests but not of its code. The import is dynamic now, and
 * this is the only module allowed to make it: everybody else goes through
 * `capture` and `withAnalytics`.
 */

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com"

type AnalyticsTask = (posthog: PostHog) => void

/** The running SDK, once a yes has loaded and started it. */
let client: PostHog | null = null
let loading: Promise<boolean> | null = null
/** The latest answer, so a no given while the SDK downloads still wins. */
let wanted = false
/** What happened while it downloaded. Dropped, not sent, if the answer turns to no. */
let waiting: AnalyticsTask[] = []

/** Test seam. Module state outlives a test file otherwise. */
export function __resetAnalyticsForTests(): void {
  client = null
  loading = null
  wanted = false
  waiting = []
}

function initialise(posthog: PostHog): void {
  posthog.init(POSTHOG_KEY as string, {
    api_host: POSTHOG_HOST,
    // Pageviews are captured manually on route change (App Router soft
    // navigations don't reload the document). Pageleave powers the
    // "time on results screen" engagement KPI.
    capture_pageview: false,
    capture_pageleave: true,
    persistence: "localStorage+cookie",
    // Privacy-first defaults: honor the browser's Do Not Track signal, and
    // keep autocapture off so we only send the explicit product events we
    // defined.
    respect_dnt: true,
    autocapture: false,
    disable_session_recording: true,
    // No client IP in the event payload. This used to be `ip: false`, which
    // posthog-js 1.396.6 ignores ("has NO EFFECT AT ALL"), and three pieces of
    // privacy copy rested on it (H-17). What this hook does and does not cover —
    // the connection still carries the IP to PostHog — is spelled out in
    // lib/analytics/posthog-privacy.ts.
    before_send: stripClientIp,
  })

  client = posthog
}

function load(): Promise<boolean> {
  loading ??= import("posthog-js")
    .then(({ default: posthog }) => {
      if (!wanted) {
        return false
      }

      initialise(posthog)
      for (const task of waiting) {
        task(posthog)
      }

      return true
    })
    // Offline, or a blocker that refuses the file. The page owes nothing to
    // analytics, so it goes on without it; the next yes or event tries again.
    .catch(() => false)
    .finally(() => {
      waiting = []
      loading = null
    })

  return loading
}

/**
 * Brings the SDK in line with `state`, and answers whether analytics may run.
 *
 * Called on every consent change, so the answer and the SDK's actual state
 * cannot drift apart, which is precisely how an earlier version went wrong. A no
 * takes effect before this returns; only a first yes has something to wait for.
 */
export function applyConsentToAnalytics(state: ConsentState): Promise<boolean> {
  if (!POSTHOG_KEY) {
    return Promise.resolve(false)
  }

  wanted = analyticsAllowed(state)

  if (wanted) {
    if (!client) {
      return load()
    }

    // Already running and previously opted out: let it send again without a
    // second `init`, which would re-register listeners.
    client.opt_in_capturing()

    return Promise.resolve(true)
  }

  waiting = []

  // Withdrawn. Only meaningful if something was started: opting out of an
  // uninitialised SDK is a no-op at best.
  if (client) {
    client.opt_out_capturing()
    // Drops the distinct id and stored properties. Without it the vendor keeps
    // an identifier tied to a person who withdrew, which is the part that makes
    // the withdrawal reach them rather than stopping at our call sites.
    client.reset()
  }

  return Promise.resolve(false)
}

/**
 * Runs `task` with the SDK, now or as soon as it has loaded, and only for
 * someone whose current answer is yes. False when it will not run.
 */
export function withAnalytics(task: AnalyticsTask): boolean {
  if (!POSTHOG_KEY || !analyticsAllowed(readConsent())) {
    return false
  }

  if (client) {
    task(client)
  } else {
    wanted = true
    waiting.push(task)
    void load()
  }

  return true
}

/**
 * Sends one event, behind the gate every browser event shares: without a yes in
 * the banner nothing leaves, which is the one thing the banner promises.
 */
export function capture(event: string, properties: object): boolean {
  // The time is taken here, so an event that waited for the SDK keeps its own.
  const timestamp = new Date()

  return withAnalytics((posthog) => {
    posthog.capture(event, { ...properties }, { timestamp })
  })
}
