/** Shared types for the browser audio-analysis spike. */

import type { EnergyEnvelope } from "./energy-envelope"
import type { KeyProfileSet } from "./key-detection"

/** Frame size Meyda runs on. Must be a power of two. */
export const FRAME_SIZE = 2048

/**
 * Hop between frames. Equal to the frame size (no overlap): 50% overlap doubles
 * the frame count for a marginal accuracy gain on dance music.
 *
 * Cost is exactly linear in frame count — measured, see
 * docs/spike-browser-audio-analysis.md. Doubling this to 4096 halves analysis
 * time and barely moves flux/entropy/key, but it does shift the onset rate
 * (which is measured per frame), so raising it means recalibrating that first.
 */
export const HOP_SIZE = 2048

export interface AudioFeatures {
  /** Mean RMS across frames, 0…1. Proxy for loudness. */
  rmsMean: number
  /** 95th-percentile RMS — how loud the loud parts actually get. */
  rmsPeak: number
  /** Mean spectral flux: how fast the spectrum changes frame to frame. */
  fluxMean: number
  /** Mean normalised spectral entropy, 0…1. */
  entropyMean: number
  /** Detected onsets per second. */
  onsetRate: number
  /** Averaged 12-bin pitch-class profile over every analysed frame, index 0 = C. */
  chroma: number[]
  /**
   * One averaged chroma per analysed window, so the key detector can let the
   * windows vote rather than trusting a single average of the whole track. A short
   * track analysed whole yields exactly one entry.
   */
  chromaSegments: number[][]
  /** Frames actually analysed. */
  frameCount: number
  /**
   * Seconds of audio the analysed frames covered — which is less than the track's
   * duration whenever it was sampled in windows (see lib/audio/sample-windows.ts).
   * Present so nobody reads these aggregates as a whole-track measurement when
   * they aren't one.
   */
  analyzedSeconds: number
  /**
   * Estimated distance from A = 440, in semitones, on the `banded-tuned` path;
   * 0 on the others because they don't estimate it.
   *
   * Reported so a run can be told apart from a broken estimator: if this is 0.00
   * for every track in a library, the correction isn't measuring anything and any
   * change in accuracy came from somewhere else.
   */
  tuningOffsetSemitones: number
}

export interface WorkerRequest {
  id: string
  /**
   * One Float32Array per channel, transferred.
   *
   * The downmix to mono used to happen on the main thread, and that — not
   * `decodeAudioData` — was the interface freeze the spike measured at 561 ms: a
   * five-minute stereo track is ~26 million accumulate iterations plus 13
   * million divides, in JavaScript, between two paints. Copying each channel is
   * a memcpy the engine does at native speed; the arithmetic belongs here.
   */
  channels: Float32Array[]
  sampleRate: number
  /**
   * How to turn each frame's spectrum into a pitch-class profile. Belongs in the
   * request rather than applied afterwards — unlike the key profiles, which are
   * correlated against an already-computed chroma, this changes how the chroma
   * itself is built, so it has to happen inside the frame loop.
   */
  chromaMethod?: ChromaMethod
  /**
   * Also compute a whole-track energy envelope (CUE points, phase A). Off unless
   * asked for: the import never sets it, so its cost and its output are exactly
   * what they were — tests/audio-worker-baseline.test.ts holds it to that.
   */
  envelope?: boolean
}

/**
 * - **meyda** — Meyda's own chroma extractor, over the whole spectrum. What the
 *   21% baseline was measured with.
 * - **banded** — ours: band-limited to where a 2048-point FFT can resolve a
 *   semitone, aggregated with a temporal median. See lib/audio/chroma.ts for the
 *   arithmetic behind the band.
 * - **wide** — a second pass at a 8192-sample frame, which resolves semitones down
 *   to 90 Hz instead of 362 and so keeps the bass where this genre puts its harmony.
 *   The `banded` result argued for this: cutting the unresolvable band made accuracy
 *   worse, which says the band held signal and what was missing was resolution.
 * - **hpss** — full harmonic/percussive separation before the band: a median along
 *   time keeps what is sustained, a median along frequency keeps what is
 *   broadband, and a soft mask splits each bin between them. The banded variant was
 *   only the cheap half of this. See lib/audio/hpss.ts.
 * - **banded-tuned** — the same band, plus a tuning correction estimated over the
 *   whole track before folding to twelve classes. See lib/audio/tuning.ts. Held
 *   separate from `banded` so a run can tell whether the band helped, whether the
 *   tuning helped, or whether only the two together do.
 */
export const CHROMA_METHODS = [
  "meyda",
  "banded",
  "banded-tuned",
  "wide",
  "hpss",
] as const

/** Derived from the list so the harness picker and the type can't drift apart. */
export type ChromaMethod = (typeof CHROMA_METHODS)[number]

/**
 * The key detector's default: which chroma it reads and which pair of key
 * profiles it correlates against. The one place both are chosen — the product
 * (`analyze-track.ts`, the worker) and `scripts/key-accuracy.mjs` read it from
 * here, so the variant a report calls "the default" is the one users get.
 *
 * `wide + temperley` since 8 Dec 2026, decided on
 * docs/key-accuracy-2026-12-07.md: against Traktor's key on 715 tracks it agrees
 * on 35 % where `meyda + krumhansl` agreed on 27 % (paired sign test p ≈ 0.0004,
 * and p ≈ 0.001 on the 662 tracks outside the first run). Traktor is another
 * detector, not an ear-checked answer — and 35 % is why `key_detection` stays
 * `planned`.
 */
export const DEFAULT_KEY_VARIANT: {
  readonly chromaMethod: ChromaMethod
  readonly keyProfiles: KeyProfileSet
  /**
   * How much better, in Pearson correlation, a major candidate has to fit a
   * window than the best minor one to win it. 0 is the plain K-S answer.
   * See `detectKeyFromChroma` and docs/key-accuracy-mode-2026-12-08.md.
   */
  readonly majorMargin: number
} = { chromaMethod: "wide", keyProfiles: "temperley", majorMargin: 0 }

/** `method|profiles`, the shape `keyByVariant` is keyed by. */
export const DEFAULT_KEY_VARIANT_ID = `${DEFAULT_KEY_VARIANT.chromaMethod}|${DEFAULT_KEY_VARIANT.keyProfiles}`

/** The major margin of DEFAULT_KEY_VARIANT; 0 means off. */
export const DEFAULT_MAJOR_MARGIN: number = DEFAULT_KEY_VARIANT.majorMargin

/** The chroma half of DEFAULT_KEY_VARIANT. */
export const DEFAULT_CHROMA_METHOD: ChromaMethod = DEFAULT_KEY_VARIANT.chromaMethod

/**
 * One chroma method's output for a track: the whole-track profile and the
 * per-window profiles the vote reads.
 */
export interface ChromaVariant {
  chroma: number[]
  chromaSegments: number[][]
}

export type WorkerResponse =
  | {
      id: string
      ok: true
      features: AudioFeatures
      /**
       * Every chroma method's profile, from the same frame pass.
       *
       * All three cost almost nothing next to each other because the FFT — ~88% of
       * the work — is already done by the time any of them is computed. Producing
       * them together is what lets one run compare every variant, instead of the
       * three separate runs (and three screenshots) it used to take.
       */
      variants: Record<ChromaMethod, ChromaVariant>
      analyzeMs: number
      /**
       * Only when the request asked for it. `analyzeMs` does not include it, so the
       * feature pass stays comparable with every earlier run; its own wall-clock is
       * `envelopeMs`.
       */
      envelope?: EnergyEnvelope
      envelopeMs?: number
    }
  | { id: string; ok: false; error: string }

/** What `guess()` from web-audio-beat-detector returned for a track. */
export interface BeatGuess {
  /** Rounded to an integer by the library before it computes the offset. */
  bpm: number
  /** Seconds to the first beat, folded into one beat period. */
  offset: number
  /**
   * The unrounded tempo — the same number `analyze()` returns. The library's
   * worker returns it but its published type omits it, so it is read defensively
   * and null when absent.
   */
  tempo: number | null
}

/** Present on a TrackAnalysis only when CUE measurement was asked for. */
export interface CueMeasurement {
  envelope: EnergyEnvelope
  /** Wall-clock of the envelope pass, inside the worker. */
  envelopeMs: number
  guess: BeatGuess | null
  /** Wall-clock of `guess()`, which renders and peak-picks the track again. */
  guessMs: number
  guessError: string | null
}

/** Everything the harness measures for one file. */
export interface TrackAnalysis {
  fileName: string
  fileSizeBytes: number
  durationSeconds: number
  /** Wall-clock for decodeAudioData. */
  decodeMs: number
  /** Wall-clock for BPM detection. */
  bpmMs: number
  /** Wall-clock for the framewise feature pass (inside the worker). */
  featuresMs: number
  /** Total wall-clock for the file, including transfer overhead. */
  totalMs: number
  /** Analysed seconds of audio per second of wall clock. Higher is better. */
  realtimeFactor: number
  bpm: number | null
  detectedKey: string | null
  keyConfidence: number | null
  keyMargin: number | null
  /**
   * Share of analysed windows that voted for the detected key, 0…1.
   *
   * The number to trust over `keyConfidence`: correlation against an averaged
   * chroma reported 0.4–0.85 while getting the mode wrong, whereas three windows
   * that disagree can only report 0.33.
   */
  keyAgreement: number | null
  /** Windows that produced a usable vote. */
  keySegments: number | null
  /**
   * Every (chroma method × key profile set) combination's answer for this track,
   * keyed "chroma|profiles".
   *
   * Filled from one frame pass, so a single run can compare all six instead of
   * needing one run per combination and a human reading numbers off a screenshot.
   */
  keyByVariant: Record<string, string | null>
  features: AudioFeatures | null
  /** From the file's own tags, for an accuracy comparison. */
  taggedBpm: number | null
  taggedKey: string | null
  error: string | null
  /** Only when `cueMeasurement` was set — absent, not null, on the import path. */
  cue?: CueMeasurement
}
