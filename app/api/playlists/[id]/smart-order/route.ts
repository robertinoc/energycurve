import { createHash, randomUUID } from "node:crypto"

import Anthropic from "@anthropic-ai/sdk"
import { withAuth } from "@workos-inc/authkit-nextjs"
import { NextResponse } from "next/server"

import { captureServerEvent } from "@/lib/analytics/posthog-server"
import { aiOrderingUpgrade } from "@/lib/product/sales-walls"
import { CONTEXT_DISPLAY_NAMES } from "@/lib/content/analysis-copy"
import { analyzePlaylist } from "@/lib/engine/analysis"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { optimizeOrder, REORDER_MAX_TRACKS } from "@/lib/engine/reorder"
import {
  diagnoseOrder,
  isRepairable,
  repairOrder,
  UNPARSED,
  type AnswerDiagnosis,
} from "@/lib/smart-order/answer"
import { classifyFailure } from "@/lib/smart-order/classify-failure"
import { withOneRetry, type AttemptOutcome } from "@/lib/smart-order/retry"
import { smartOrderThinking } from "@/lib/smart-order/thinking"
import {
  runSmartOrder,
  type SmartOrderResult,
} from "@/lib/smart-order/run"
import { logError, logInfo } from "@/lib/observability/logger"
import { isSuspended, SUSPENDED_RESPONSE } from "@/lib/auth/suspension"
import { consumeRateLimit } from "@/services/rate-limit-service"
import {
  GENRE_LABELS,
  type PlaylistContext,
  type SupportedGenre,
} from "@/lib/product/strategy"
import { quotaFor } from "@/lib/product/capabilities"
import {
  countPlacedIds,
  encodeSmartOrderEvent,
  type SmartOrderEvent,
  type SmartOrderStage,
} from "@/lib/smart-order/stream"
import { getOwnedPlaylistWithTracks } from "@/services/playlist-service"
import { getProfileBilling } from "@/services/billing-service"
import { resolveDjTarget, type DjTarget } from "@/services/dj-target-service"
import { consumeQuota, readQuota } from "@/services/usage-service"
import { consumeSmartOrderCancellation } from "@/services/smart-order-cancel-service"
import { recordSmartOrderRun } from "@/services/smart-order-run-service"
import { alertOnStructuralFallback } from "@/services/smart-order-alert-service"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"
import type { ResolvedTrackEnergy } from "@/types/analysis"

export const dynamic = "force-dynamic"

/**
 * Without this the platform decides; with it the platform still has the last
 * word, so our own deadline below must fire first.
 *
 * 300 is the ceiling AND the default on this project's actual plan (Hobby with
 * Fluid compute — read from the Vercel project API and the duration docs on
 * 26/11/2026, not assumed). The previous value, 60, came with a comment
 * claiming 60s was "the ceiling on every Vercel plan": it isn't, and that
 * belief is what made the kill look unavoidable. The generation has no bound
 * of its own while it streams (see SMART_ORDER_DEADLINE_MS), so the platform
 * killed the function at 60s, the NDJSON stream ended without a terminal
 * event, and the DJ paid for an attempt that delivered nothing — not even the
 * heuristic this route exists to fall back to.
 */
export const maxDuration = 300

/**
 * Zone 4 of the analysis redesign: smart ordering. Calls the Claude API from
 * the server (the key never reaches the client), asks for a strict-JSON
 * reorder of the playlist, validates it against the exact track-id set, and
 * falls back to a local heuristic (ascending energy + two deliberate
 * breathers) when the API is unavailable, slow, or answers invalidly.
 */

// SmartOrderResult and the two guarantees around producing one (a terminal
// event always goes out; the Claude call has a real wall-clock bound) live in
// lib/smart-order/run.ts, where they are testable without HTTP or the SDK.

/**
 * Bounds the time to response HEADERS only. The SDK's `timeout` option arms a
 * timer around the fetch and clears it in the fetch's own `finally` — and
 * `fetch()` resolves when headers arrive, not when the body ends (verified in
 * `fetchWithTimeout`, `@anthropic-ai/sdk/client.mjs`, v0.115.0). On a
 * streaming call that is a couple of seconds in, so this constant never fired
 * mid-generation and was not the budget it read as. It stays because a
 * connection that can't even produce headers in 40s deserves to fail fast.
 */
const CLAUDE_TIMEOUT_MS = 40_000

/**
 * The real budget: wall clock over the WHOLE Claude call, stream included.
 *
 * When it expires, the upstream request is aborted (every extra second of an
 * abandoned stream is billed — an aborted attempt costs the input tokens plus
 * whatever output was generated up to the cut), the DJ gets the heuristic
 * order with `reason: "timeout"`, and the stream still ends with `done`.
 *
 * 45 s since Robertino's decision of 17/12/2026 (was 120 s from #311). The
 * data behind it, from production between 08/12 and 17/12, thinking off: 10
 * orders made by the AI, typically 6.5 s, at most 7.9 s, sets of up to 67
 * tracks. 45 s is over five times the slowest of those. Not measured in that
 * configuration: 80 tracks, the REORDER_MAX_TRACKS ceiling (synthetic, with
 * the earlier configuration: ~25 s).
 *
 * The deadline covers everything the AI gets, including the single retry
 * after an answer that can't be repaired (see `orderWithRetry`): a retry only
 * starts if enough of the 45 s is left for it.
 *
 * Margin to the 300 s platform kill: deadline + heuristic for 80 tracks (~2 s
 * measured) + quota/record writes still leaves minutes to spare.
 */
const SMART_ORDER_DEADLINE_MS = 45_000

/** The model when `SMART_ORDER_MODEL` isn't set. Unchanged by the 02/12 decision. */
const SMART_ORDER_DEFAULT_MODEL = "claude-opus-5"

const cache = new Map<string, SmartOrderResult>()
const CACHE_MAX_ENTRIES = 200

function cacheKey(
  playlistId: string,
  tracks: { id: string; bpm: number | null; key: string | null; energy: number }[],
  genre: string,
  context: string,
  /**
   * The curve the AI is asked to follow. In the key since 18/12/2026: before,
   * changing the set's shape and asking again returned the order made for
   * the old shape, without calling the model. The curve itself rather than
   * shape and template ids, so editing a template's points changes it too.
   */
  targetCurve: number[]
): string {
  const hash = createHash("sha1")
    .update(JSON.stringify({ tracks, genre, context, targetCurve }))
    .digest("hex")
  return `${playlistId}:${hash}`
}

/** Local heuristic: ascending energy with two deliberate breathers (the two
 * lowest-energy tracks) re-inserted at ~35% and ~72% of the set. */
/**
 * Last resort for sets too long to search: ascending energy with two breathers.
 *
 * Reads no keys, which is exactly why it is the last resort and not the
 * fallback. Kept for sets past `REORDER_MAX_TRACKS`, where the alternative is
 * no order at all.
 */
function ascendingEnergyOrder(
  tracks: { id: string; energy: number; position: number }[]
): SmartOrderResult {
  const ascending = [...tracks].sort(
    (a, b) => a.energy - b.energy || a.position - b.position
  )

  const order = ascending.map((track) => track.id)
  const breathers: string[] = []

  if (order.length >= 6) {
    // The two lowest-energy tracks become the breathers: pulled from the
    // front of the ascending ramp and dropped at 35% / 72% of the set.
    const [first, second] = order.splice(0, 2)
    const at35 = Math.round(0.35 * (tracks.length - 1))
    const at72 = Math.round(0.72 * (tracks.length - 1))
    order.splice(Math.min(at35, order.length), 0, first)
    order.splice(Math.min(at72, order.length), 0, second)
    breathers.push(first, second)
  }

  return { order, rationale: "", breathers, source: "fallback" }
}

/**
 * The order used when the model doesn't answer.
 *
 * This used to be a pure energy sort that read no keys at all — which meant the
 * product had two reorder paths, one that weighs harmony and one that ignores
 * it, and the one that ignores it was the one that ran whenever the other
 * failed. An alpha user asked whether the reordering respects harmonic
 * compatibility; the honest answer was "yes, except in the order you are
 * actually looking at".
 *
 * `optimizeOrder` is the same engine behind the analysis suggestions: energy
 * curve plus a weighted harmonic ratio, and it already degrades to energy-only
 * when too few tracks have a readable key. Reusing it costs nothing and closes
 * the gap.
 */
function heuristicOrder(
  tracks: { id: string; energy: number; position: number }[],
  energies: ResolvedTrackEnergy[],
  genre: SupportedGenre,
  context: PlaylistContext,
  /** The DJ's curve, gated: the same one the AI was told to follow. */
  target: DjTarget
): SmartOrderResult {
  if (energies.length > REORDER_MAX_TRACKS) {
    return ascendingEnergyOrder(tracks)
  }

  const optimized = optimizeOrder(
    energies,
    genre,
    context,
    target.targetShape,
    target.targetAnchors
  )

  return {
    order: optimized.order.map((index) => tracks[index].id),
    rationale: "",
    breathers: [],
    source: "fallback",
  }
}

/** Strict permutation check: same ids, nothing missing, nothing extra. */
function isValidOrder(order: unknown, ids: ReadonlySet<string>): order is string[] {
  return (
    Array.isArray(order) &&
    order.length === ids.size &&
    order.every((id): id is string => typeof id === "string" && ids.has(id)) &&
    new Set(order).size === order.length
  )
}

const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    order: {
      type: "array",
      items: { type: "string" },
      description: "Every track id exactly once, in the new play order.",
    },
    rationale: {
      type: "string",
      description: "One short paragraph explaining the order, in English.",
    },
    breathers: {
      type: "array",
      items: { type: "string" },
      description: "Track ids used as deliberate breathers (1-2).",
    },
  },
  required: ["order", "rationale", "breathers"],
  additionalProperties: false,
} as const

/** Headers that keep a chunked response from being buffered into one blob. */
const NDJSON_HEADERS = {
  "content-type": "application/x-ndjson; charset=utf-8",
  // Vercel's cache and any intermediary proxy will happily buffer a response of
  // unknown length, which would defeat the entire point of streaming this.
  "cache-control": "no-store, no-transform",
  "x-accel-buffering": "no",
} as const

/** A complete, already-known sequence of events. */
function ndjson(events: SmartOrderEvent[]): Response {
  return new Response(events.map(encodeSmartOrderEvent).join(""), {
    headers: NDJSON_HEADERS,
  })
}

async function claudeOrder(
  tracks: {
    id: string
    title: string
    artist: string
    bpm: number | null
    key: string | null
    energy: number
  }[],
  genre: string,
  context: string,
  targetCurve: number[],
  /**
   * Aborting this signal drops the upstream connection mid-stream — it is how
   * the deadline in `runSmartOrder` stops a generation that won't finish in
   * time from billing until it finishes on its own.
   */
  signal: AbortSignal,
  /**
   * Called as the model commits each track id. Advisory only — the answer is
   * still validated in full below, so a run that reports 40/40 can still be
   * discarded and fall back to the heuristic.
   */
  onPlaced?: (placed: number) => void,
  /**
   * Called when the model opens a reasoning block or starts writing the
   * answer — the only things that happen before the first id, read off the
   * stream rather than guessed from the clock. Fires each stage once.
   */
  onStage?: (stage: SmartOrderStage) => void
): Promise<AttemptOutcome> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return { ok: false, reason: "not_configured" }
  }

  /**
   * The model never sees the database uuids: each track is named by its
   * 1-based position as a string ("1".."80"). A uuid is ~27 tokens and the
   * model has to think about and then re-emit every one of them; at 80 tracks
   * that alone was ~3,000 output tokens before a word of rationale. Short
   * aliases cut the measured 80-track answer from ~98s to well inside the
   * deadline (see the PR table) and make the order cheaper to produce —
   * the answer is mapped back to real ids right below, and validation runs on
   * the real ids, so nothing downstream changes.
   */
  const idOfAlias = new Map(tracks.map((track, index) => [String(index + 1), track.id]))

  /**
   * No SDK retry. The SDK retries timeouts and transport errors, and each of
   * its retries would spend the deadline on the same failure. The one retry
   * this route does make is ours, for an unusable answer only, and only when
   * enough of the deadline is left (`withOneRetry`).
   */
  const client = new Anthropic({ maxRetries: 0 })
  const model = process.env.SMART_ORDER_MODEL || SMART_ORDER_DEFAULT_MODEL

  const stream = client.messages.stream(
    {
      model,
      ...smartOrderThinking(model),
      /**
       * Reasoning tokens are output tokens, so they draw from this budget too.
       * A ceiling that isn't reached costs nothing, and a truncated answer is
       * not a JSON document — so the ceiling stays generous and the cost bound
       * is the deadline, which cuts a runaway by wall clock rather than by
       * leaving it a malformed answer to pay for.
       */
      max_tokens: 64000,
      /**
       * `effort: "low"`, and thinking off (see `smartOrderThinking`).
       *
       * On Claude Opus 5 thinking is on by default, at effort `high`. `medium`
       * was the first step down and was not enough: on 26/11/2026 three
       * 21-track orderings ran past the then-60s ceiling without placing a
       * track. `low` came next, measured (26/11, PR table). With thinking
       * still on at `low`, the model decides when to reason, and on 02/12 the
       * same 43-track set took 8 s once and 93 s the next time. Turning it off
       * is the 02/12 decision; effort stays `low`, which also sets how much
       * the model writes.
       */
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: RESPONSE_SCHEMA },
      },
      system:
        "You are an expert DJ set architect. You reorder tracklists to follow " +
        "an ideal energy curve while keeping transitions mixable. Rules: " +
        "1) follow the ideal curve for the given context as closely as possible; " +
        "2) maximize harmonically compatible consecutive transitions on the " +
        "Camelot wheel (same key, ±1 hour, or relative major/minor); " +
        "3) place 1-2 deliberate breathers (short energy dips) mid-set; " +
        // Rule 4 follows the curve's end since 18/12/2026 (pendientes row 59):
        // the curve can be the DJ's own and end low (landing, after hours, a
        // falling template), and "always a high closer" contradicted it.
        "4) end where the ideal curve ends (a strong, high-energy closer when it ends high); " +
        "5) never place two tracks by the same artist back to back. " +
        "Return every track id exactly once.",
      messages: [
        {
          role: "user",
          content: JSON.stringify({
            context,
            genre,
            ideal_curve: targetCurve,
            tracks: tracks.map(({ title, artist, bpm, key, energy }, index) => ({
              id: String(index + 1),
              title,
              artist,
              bpm,
              key,
              energy,
            })),
          }),
        },
      ],
    },
    { timeout: CLAUDE_TIMEOUT_MS, signal }
  )

  if (onStage) {
    const seen = new Set<SmartOrderStage>()

    stream.on("streamEvent", (event) => {
      if (event.type !== "content_block_start") {
        return
      }

      const stage: SmartOrderStage | null =
        event.content_block.type === "thinking" ||
        event.content_block.type === "redacted_thinking"
          ? "thinking"
          : event.content_block.type === "text"
            ? "writing"
            : null

      if (stage && !seen.has(stage)) {
        seen.add(stage)
        onStage(stage)
      }
    })
  }

  if (onPlaced) {
    let accumulated = ""
    let lastPlaced = 0

    stream.on("text", (delta) => {
      accumulated += delta
      const placed = countPlacedIds(accumulated)

      // Monotonic by construction, but guard anyway: a bar that goes backwards
      // reads as a bug even when the underlying count is right.
      if (placed > lastPlaced) {
        lastPlaced = placed
        onPlaced(placed)
      }
    })
  }

  // The `timeout` above only covers the wait for headers, which for a stream
  // is the first second. The whole-call budget lives in runSmartOrder's race
  // (SMART_ORDER_DEADLINE_MS): when it expires, the `signal` above aborts this
  // stream and this await rejects with APIUserAbortError.
  const response = await stream.finalMessage()

  if (response.stop_reason === "refusal") {
    return { ok: false, reason: "refusal" }
  }

  // A capped or context-exceeded answer is a partial JSON document. Named
  // rather than parsed: feeding it to JSON.parse throws, and a thrown parse
  // error reported as "something went wrong" is how this failure hid.
  if (
    response.stop_reason === "max_tokens" ||
    response.stop_reason === "model_context_window_exceeded"
  ) {
    logInfo("smart_order.answer_truncated", {
      stopReason: response.stop_reason,
      maxTokens: 64000,
      outputTokens: response.usage?.output_tokens ?? null,
    })

    return { ok: false, reason: "truncated" }
  }

  const text = response.content.find((block) => block.type === "text")?.text

  // From here on every failure is an invalid answer, and each one says what
  // was wrong with it, in counts (lib/smart-order/answer.ts).
  const ids = tracks.map((track) => track.id)
  const invalid = (diagnosis: AnswerDiagnosis): AttemptOutcome => {
    logInfo("smart_order.invalid_answer", {
      trackCount: tracks.length,
      problem: diagnosis.problem,
      missing: diagnosis.missing,
      unknown: diagnosis.unknown,
      duplicated: diagnosis.duplicated,
    })

    return { ok: false, reason: "invalid_answer", diagnosis, retryable: true }
  }

  if (!text) {
    return invalid(UNPARSED)
  }

  let parsed: {
    order?: unknown
    rationale?: unknown
    breathers?: unknown
  }

  try {
    parsed = JSON.parse(text)
  } catch {
    // Structured outputs make this close to impossible, which is exactly why it
    // must not be the branch that swallows every other failure.
    return invalid(UNPARSED)
  }

  // The model answered in aliases; translate back to real ids before
  // validating. An unknown alias maps to nothing and a duplicated alias maps
  // to a duplicated id — both fail the same permutation check as before.
  const order = Array.isArray(parsed.order)
    ? parsed.order.map((alias) =>
        typeof alias === "string" ? idOfAlias.get(alias) : undefined
      )
    : null

  const idSet = new Set(ids)
  const diagnosis = diagnoseOrder(order, ids)
  let finalOrder: string[]
  let repaired = false

  if (diagnosis === null && isValidOrder(order, idSet)) {
    finalOrder = order
  } else if (diagnosis && order && isRepairable(diagnosis, tracks.length)) {
    // A small, deterministic slip (decision of 17/12/2026): drop repeats and
    // unknown entries, place the missing tracks by the target curve, keep
    // everything else where the AI put it. Marked, logged and recorded.
    finalOrder = repairOrder(order, tracks, targetCurve)
    repaired = true

    logInfo("smart_order.answer_repaired", {
      trackCount: tracks.length,
      missing: diagnosis.missing,
      unknown: diagnosis.unknown,
      duplicated: diagnosis.duplicated,
    })
  } else {
    return invalid(diagnosis ?? UNPARSED)
  }

  const breathers = Array.isArray(parsed.breathers)
    ? parsed.breathers
        .map((alias) =>
          typeof alias === "string" ? idOfAlias.get(alias) : undefined
        )
        .filter((id): id is string => typeof id === "string" && idSet.has(id))
    : []

  return {
    ok: true,
    value: {
      order: finalOrder,
      rationale: typeof parsed.rationale === "string" ? parsed.rationale : "",
      breathers,
      ...(repaired && diagnosis ? { repaired: true, diagnosis } : {}),
    },
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { user } = await withAuth()

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const profile = await syncProfileFromWorkOSUser({
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
  })

  // Suspension is checked here and not only at the dashboard shell: this is the
  // one route that costs real money per call, and a page gate does not stop a
  // live session from calling an API. `profile` already carries the flag.
  if (isSuspended(profile)) {
    return NextResponse.json(SUSPENDED_RESPONSE.body, {
      status: SUSPENDED_RESPONSE.status,
    })
  }

  const playlist = await getOwnedPlaylistWithTracks(profile.id, id)

  if (!playlist) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  if (!playlist.genre || !playlist.context || playlist.tracks.length < 2) {
    return NextResponse.json({ error: "not_analyzable" }, { status: 422 })

  }

  const rate = await consumeRateLimit({
    key: `smart-order:${profile.id}`,
    limit: 6,
    windowMs: 5 * 60_000,
  })

  if (!rate.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(rate.retryAfterMs / 1000)) },
      }
    )
  }

  // Narrowed once here: the 422 above already proved both are set, but the
  // closure below is past TypeScript's reach.
  const genre: SupportedGenre = playlist.genre
  const context: PlaylistContext = playlist.context

  const energies = resolveTrackEnergies(
    playlist.tracks,
    playlist.context,
    playlist.genre
  )
  const tracks = playlist.tracks.map((track, index) => ({
    id: track.id,
    title: track.name,
    artist: track.artist,
    bpm: track.bpm,
    key: track.musical_key,
    energy: energies[index]?.score ?? 0,
    position: track.position,
  }))

  // Read before the cache, not only for the quota below: the curve the AI is
  // asked to follow depends on the plan (a shape is PRO, a template PRO+),
  // and that curve is part of the cache key. Reading the plan charges nothing.
  const billing = await getProfileBilling(profile.id)
  const target = await resolveDjTarget(profile.id, playlist, billing)

  // Ideal curve from the same engine that scores the set, against the curve
  // the DJ chose (decision of 18/12/2026, pendientes row 58): the screen
  // scores the AI's order against it, so the AI has to aim at it. Until then
  // this analysis got neither shape nor template, and the AI was always told
  // the genre and context curve.
  const analysis = analyzePlaylist({
    curve: tracks.map((track) => track.energy),
    genre: playlist.genre,
    context: playlist.context,
    trackMeta: energies.map((entry) => ({
      source: entry.source,
      bpm: entry.bpm,
    })),
    targetShape: target.targetShape,
    targetAnchors: target.targetAnchors,
  })

  const key = cacheKey(
    playlist.id,
    tracks.map(({ id, bpm, key: musicalKey, energy }) => ({
      id,
      bpm,
      key: musicalKey,
      energy,
    })),
    playlist.genre,
    playlist.context,
    analysis.targetCurve
  )
  const cached = cache.get(key)

  if (cached) {
    // Deliberately before the quota gate: a cache hit makes no Claude call, so
    // charging for it would meter our infrastructure rather than our cost — and
    // would make someone's monthly allowance depend on when we last deployed,
    // since the cache is per-process and resets.
    //
    // Still answered as a stream so the client has exactly one response shape
    // to parse; it just arrives complete in a single event.
    return ndjson([
      { type: "done", order: cached.order, source: cached.source },
    ])
  }

  // The only quota that maps to real money per use. Read before calling Claude
  // so an over-limit user is refused instead of billed-for-and-refused.
  const aiLimit = quotaFor(billing.plan, billing.status, "ai_ordering")
  const quota = await readQuota(profile.id, "ai_ordering", aiLimit)

  if (!quota.allowed) {
    captureServerEvent(profile.id, "plan_limit_reached", {
      capability: "ai_ordering",
      plan: billing.plan,
      used: quota.used,
      limit: quota.limit,
    })

    // What unlocks more, so the client can name the right plan rather than
    // hardcoding one that may move. This said "pro_plus" to everyone, FREE
    // included, whose next step is PRO.
    const upgradeTo = aiOrderingUpgrade(billing.plan, billing.status)

    // The page normally shows the wall before the click (the button is off once
    // the month is spent); this is the race — another tab, a stale page — and
    // the workbench answers it with the same wall, so it counts as shown here.
    if (upgradeTo) {
      captureServerEvent(profile.id, "sales_wall_shown", {
        wall: "ai_ordering_limit",
        plan: billing.plan,
        used: quota.used,
        limit: quota.limit,
      })
    }

    return NextResponse.json(
      {
        error: "quota_exceeded",
        capability: "ai_ordering",
        used: quota.used,
        limit: quota.limit,
        upgradeTo,
      },
      { status: 402 }
    )
  }

  const contextName =
    CONTEXT_DISPLAY_NAMES[playlist.context]?.en ?? playlist.context
  const genreName = GENRE_LABELS[playlist.genre] ?? playlist.genre

  // Everything that can fail with a meaningful status code — auth, ownership,
  // quota, the cache hit — has already answered above. Only now do we commit to
  // a 200 with a body that arrives over time, because once the first byte is
  // out the status code can no longer be changed.
  const encoder = new TextEncoder()
  const total = tracks.length

  // Names this run so the DJ's Cancel can reach it. Sent to the client in the
  // `start` event; on cancel the client POSTs it to the cancel route, which is
  // what stops a cancelled run from being charged when the fetch abort never
  // reaches this function (Vercel). See `afterResult` below.
  const orderId = randomUUID()

  // The DJ's "Cancel": the client aborts its fetch. Depending on the runtime
  // that surfaces as the request's signal, as the response stream being
  // cancelled, or both — either one stops the run (see runSmartOrder).
  const cancel = new AbortController()
  request.signal?.addEventListener("abort", () => cancel.abort(), { once: true })

  const body = new ReadableStream<Uint8Array>({
    cancel() {
      cancel.abort()
    },
    async start(controller) {
      let closed = false
      const send = (event: SmartOrderEvent) => {
        // A progress callback can race the terminal event by a tick; writing
        // into a closed controller would turn a finished order into a crash.
        if (!closed) {
          controller.enqueue(encoder.encode(encodeSmartOrderEvent(event)))
        }
      }

      await runSmartOrder(
        {
          total,
          orderId,
          deadlineMs: SMART_ORDER_DEADLINE_MS,
          callClaude: (signal, onPlaced, onStage) => {
            // One bar across both attempts: a retry starts placing from zero,
            // and a bar that goes backwards reads as a bug.
            let shown = 0
            const placedOnce = (placed: number) => {
              if (placed > shown) {
                shown = placed
                onPlaced(placed)
              }
            }

            return withOneRetry(
              () =>
                claudeOrder(
                  tracks,
                  genreName,
                  contextName,
                  analysis.targetCurve,
                  signal,
                  placedOnce,
                  onStage
                ),
              {
                deadlineAt: Date.now() + SMART_ORDER_DEADLINE_MS,
                signal,
                onRetry: (diagnosis) => {
                  logInfo("smart_order.retrying", {
                    profileId: profile.id,
                    playlistId: playlist.id,
                    trackCount: total,
                    problem: diagnosis?.problem ?? null,
                  })
                },
              }
            )
          },
          cancelSignal: cancel.signal,
          onCancel: (elapsedMs) => {
            // Not a run record: the table says who made an order, and a
            // cancelled attempt made none. The log keeps the count.
            logInfo("smart_order.cancelled", {
              profileId: profile.id,
              playlistId: playlist.id,
              trackCount: total,
              elapsedMs,
            })
          },
          heuristic: () => heuristicOrder(tracks, energies, genre, context, target),
          classify: classifyFailure,
          afterResult: async (result, { durationMs }) => {
            // The Vercel case the in-process cancel can't catch. When the DJ
            // cancels, the fetch abort often never reaches this function, so
            // runSmartOrder's cancelSignal never fires and we land here with a
            // finished order nobody received. The client also POSTed the cancel
            // route, which left a marker; reading it (and deleting it) here is
            // how a cancelled run is kept from spending the allowance or being
            // recorded as a real AI order. Fail-safe: a DB error reads as "not
            // cancelled", i.e. the pre-fix behaviour, never a thrown order.
            if (await consumeSmartOrderCancellation(orderId)) {
              logInfo("smart_order.cancelled", {
                profileId: profile.id,
                playlistId: playlist.id,
                trackCount: total,
                durationMs,
                via: "server_marker",
              })
              return
            }

            // Charged on the Claude path only. A fallback to the local
            // heuristic still returns a usable order, but it cost nothing and
            // shouldn't spend an allowance the user would rather keep for a
            // real one.
            if (result.source === "claude") {
              await consumeQuota(profile.id, "ai_ordering", aiLimit)
            }

            // The record the backstage reads to say whether smart ordering
            // works. The log line below says the same thing, but nobody reads
            // logs, and the quota above can't stand in for it: it is charged
            // only on the Claude path, so a fallback leaves no trace there.
            // Never throws.
            await recordSmartOrderRun({
              source: result.source,
              reason: result.reason ?? null,
              durationMs,
              trackCount: total,
              attempts: result.attempts,
              repaired: result.repaired ?? false,
              diagnosis: result.diagnosis ?? null,
            })

            // A reason retrying won't fix (no credit, no key, key rejected,
            // model unavailable) mails the admin, at most once a day per
            // reason. Not awaited: it runs after the response, and it gets
            // the reason and nothing else — no profile, playlist or track
            // reaches the mail. After the record above, so the mail's count
            // includes this ordering.
            if (result.source === "fallback") {
              alertOnStructuralFallback(result.reason)
            }

            logInfo("smart_order.completed", {
              profileId: profile.id,
              playlistId: playlist.id,
              source: result.source,
              // The field that makes a fallback report actionable:
              // "not_configured" is a deploy problem, "timeout" is a budget
              // problem, and they were indistinguishable from the outside
              // until now.
              reason: result.reason ?? null,
              trackCount: total,
              durationMs,
              attempts: result.attempts ?? null,
              repaired: result.repaired ?? false,
              quotaCharged: result.source === "claude",
            })

            // Only an answer the model actually produced is worth keeping: the
            // cache exists so the same tracklist isn't paid for twice. Caching
            // a fallback made "try again in a minute" a lie — the retry hit
            // the cached heuristic and Claude was never asked again for that
            // tracklist as long as the process lived.
            if (result.source === "claude") {
              if (cache.size >= CACHE_MAX_ENTRIES) {
                const oldest = cache.keys().next().value
                if (oldest) {
                  cache.delete(oldest)
                }
              }
              cache.set(key, result)
            }
          },
          // An expired budget is the deadline doing its job, not a fault — at
          // info so a genuinely broken key or a schema change stays visible in
          // the error stream instead of drowning in timeouts.
          onTimeout: (deadlineMs) => {
            logInfo("smart_order.claude_timed_out", {
              profileId: profile.id,
              playlistId: playlist.id,
              budgetMs: deadlineMs,
            })
          },
          onFailure: (error, reason) => {
            if (reason === "timeout") {
              // The SDK's own header timeout, as opposed to our stream
              // deadline (that one reports through onTimeout).
              logInfo("smart_order.claude_timed_out", {
                profileId: profile.id,
                playlistId: playlist.id,
                budgetMs: CLAUDE_TIMEOUT_MS,
              })
            } else if (reason === "unfunded") {
              // Its own event name, not a `reason` field on the shared one.
              // The banner deliberately tells the DJ nothing about this, so
              // the log is the *only* place it surfaces — and it has to be
              // greppable and alertable on its own, because unlike everything
              // else in this chain it will not stop until somebody pays an
              // invoice. Every smart order is silently running on the
              // heuristic for as long as it is true.
              logError("smart_order.claude_unfunded", error, {
                profileId: profile.id,
                playlistId: playlist.id,
                status: error instanceof Anthropic.APIError ? error.status : null,
                apiErrorType:
                  error instanceof Anthropic.APIError ? error.type : null,
              })
            } else {
              logError("smart_order.claude_failed", error, {
                profileId: profile.id,
                playlistId: playlist.id,
                reason,
                status: error instanceof Anthropic.APIError ? error.status : null,
                errorName: error instanceof Error ? error.name : null,
              })
            }
          },
          onUnexpected: (error) => {
            logError("smart_order.stream_unexpected", error, {
              profileId: profile.id,
              playlistId: playlist.id,
            })
          },
        },
        send
      )

      closed = true
      controller.close()
    },
  })

  return new Response(body, { headers: NDJSON_HEADERS })
}
