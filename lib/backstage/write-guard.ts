import { NextResponse } from "next/server"

import type { BackstageSession } from "@/lib/backstage/guard"
import { logWarn } from "@/lib/observability/logger"
import { consumeRateLimit } from "@/services/rate-limit-service"

/**
 * What every backstage endpoint that writes shares, besides the admin session
 * and the same-origin check.
 *
 * ## Why this exists (16/12/2026)
 *
 * Finding S-08 listed, among the things the admin panel lacked, that
 * `/api/backstage/*` had no rate limit. The other halves of S-08 — the
 * allowlist variable and MFA — live in consoles. This half is code.
 *
 * The same pass found that the endpoint added after the S-12 fix
 * (`users/[id]/message`, which emails a customer from the panel) had neither
 * the origin check nor the uuid check its two siblings carry. S-12 was closed
 * as "it lives in one module and all three use it"; a fourth endpoint arrived
 * and nothing noticed. `tests/backstage-write-guards.test.ts` now reads every
 * mutating handler under `app/api/backstage/` so a fifth cannot do the same.
 *
 * ## The limit, and what it is for
 *
 * Thirty writes per admin per ten minutes, across every backstage endpoint
 * together. Not a limit on a person clicking: one admin working through the
 * panel does a handful of these a day. It is a ceiling on what a stolen admin
 * session can do before anyone looks — suspend, delete and email are the three
 * things here that reach a customer — and it is deliberately shared, so that
 * spreading the damage across endpoints does not multiply it.
 *
 * Keyed by the WorkOS user id rather than the email, so the bucket row (kept a
 * day by the retention sweep) holds an opaque id and not an address.
 *
 * Fails open on a database error, like every other caller of
 * `consumeRateLimit`, and for the same reason: the writes it protects need the
 * same database.
 */
export const BACKSTAGE_WRITE_LIMIT = 30
export const BACKSTAGE_WRITE_WINDOW_MS = 10 * 60_000

/** Ids in this panel are uuids — profiles and privacy requests alike. */
export const BACKSTAGE_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function backstageWriteKey(session: BackstageSession): string {
  return `backstage-write:${session.workosUserId}`
}

/**
 * Null when the write may go ahead; a 429 when this admin has spent the window.
 */
export async function limitBackstageWrite(
  session: BackstageSession
): Promise<NextResponse | null> {
  const rate = await consumeRateLimit({
    key: backstageWriteKey(session),
    limit: BACKSTAGE_WRITE_LIMIT,
    windowMs: BACKSTAGE_WRITE_WINDOW_MS,
  })

  if (rate.allowed) {
    return null
  }

  logWarn("backstage.write_rate_limited", {
    actorEmail: session.email,
    retryAfterMs: rate.retryAfterMs,
  })

  return NextResponse.json(
    { error: "Too many admin actions in a short time. Try again shortly." },
    {
      status: 429,
      headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) },
    }
  )
}
