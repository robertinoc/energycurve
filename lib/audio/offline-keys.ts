/**
 * The product's feature worker and key detector, driven from Node.
 *
 * Nothing is re-implemented: the worker module is imported as-is and answers a
 * request through a stand-in for its worker scope (the same trick
 * tests/audio-worker-baseline.test.ts uses), and the keys come from
 * detectKeysByVariant, the function analyze-track.ts calls. What differs from
 * the browser is only the decoder in front of it — see scripts/key-accuracy.mjs.
 */

import type {
  ChromaMethod,
  ChromaVariant,
  WorkerRequest,
  WorkerResponse,
} from "./analysis-types"
import { detectKeysByVariant } from "./key-detection"

type Handler = (event: { data: WorkerRequest }) => void

let handlerPromise: Promise<{ handler: Handler; posted: WorkerResponse[] }> | null =
  null

/**
 * Loads the worker once. It registers itself on `self` at import time, so the
 * scope has to exist before the import and the handler is read after it.
 */
function loadWorker() {
  if (!handlerPromise) {
    handlerPromise = (async () => {
      const posted: WorkerResponse[] = []
      const global = globalThis as unknown as {
        self?: { postMessage: (message: WorkerResponse) => void; onmessage: unknown }
      }
      if (!global.self) {
        global.self = { postMessage: () => undefined, onmessage: null }
      }
      global.self.postMessage = (message: WorkerResponse) => {
        posted.push(message)
      }
      await import("./analyze-features.worker")
      const handler = global.self.onmessage
      if (typeof handler !== "function") {
        throw new Error("The feature worker did not register a handler.")
      }
      return { handler: handler as Handler, posted }
    })()
  }
  return handlerPromise
}

/**
 * Every "method|profiles" key for one decoded track — the same record the
 * browser stores as `keyByVariant`.
 *
 * The request is the one the import sends (no chroma method, no envelope): the
 * worker computes every variant in the one pass regardless.
 */
export async function detectKeysOffline(
  channels: Float32Array[],
  sampleRate: number
): Promise<Record<string, string | null>> {
  return detectKeysByVariant(await chromaVariantsOffline(channels, sampleRate))
}

/**
 * The worker's chroma for one decoded track, per method: the whole-track
 * profile and one per analysed window. Saved by `scripts/key-accuracy.mjs
 * --chroma` so a detector setting (a profile, the major margin) can be
 * measured over a whole library without decoding it again.
 */
export async function chromaVariantsOffline(
  channels: Float32Array[],
  sampleRate: number
): Promise<Record<ChromaMethod, ChromaVariant>> {
  const { handler, posted } = await loadWorker()
  posted.length = 0
  handler({ data: { id: "offline", channels, sampleRate } })

  const response = posted[0]
  if (!response) {
    throw new Error("The feature worker returned nothing.")
  }
  if (!response.ok) {
    throw new Error(response.error)
  }

  return response.variants
}
