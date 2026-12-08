import { describe, expect, it } from "vitest"

import {
  DEFAULT_KEY_VARIANT,
  DEFAULT_MAJOR_MARGIN,
} from "@/lib/audio/analysis-types"
import {
  balancedExact,
  chooseMargin,
  folderOf,
  halfOf,
  isMusicTrack,
  keyWithMargin,
  majorAuc,
  MARGIN_GRID,
  modeGap,
  pairedExact,
  parallelMinor,
  signTest,
  tally,
  type ChromaRow,
} from "@/lib/audio/key-margin-calibration"
import {
  detectKeyByVote,
  detectKeyFromChroma,
  keyCandidates,
  KEY_PROFILES,
  type KeyProfileSet,
} from "@/lib/audio/key-detection"

/**
 * The major margin: a major key wins a window only when it fits more than
 * `majorMargin` better than the best minor one. Off (0) it must be the plain
 * Krumhansl-Schmuckler answer, to the candidate.
 */

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

function pearson(a: readonly number[], b: readonly number[]) {
  const mean = (v: readonly number[]) => v.reduce((s, x) => s + x, 0) / v.length
  const ma = mean(a)
  const mb = mean(b)
  let cov = 0
  let va = 0
  let vb = 0
  for (let i = 0; i < a.length; i += 1) {
    cov += (a[i] - ma) * (b[i] - mb)
    va += (a[i] - ma) ** 2
    vb += (b[i] - mb) ** 2
  }
  return cov / Math.sqrt(va * vb)
}

/** All 24 candidates, computed here independently of the detector. */
function candidates(chroma: readonly number[], profiles: KeyProfileSet) {
  const out: Array<{ key: string; scale: "major" | "minor"; r: number }> = []
  for (let tonic = 0; tonic < 12; tonic += 1) {
    for (const scale of ["major", "minor"] as const) {
      const profile = KEY_PROFILES[profiles][scale]
      const expected = chroma.map((_, pc) => profile[(pc - tonic + 12) % 12])
      out.push({ key: NAMES[tonic] + (scale === "minor" ? "m" : ""), scale, r: pearson(chroma, expected) })
    }
  }
  return out
}

/** A deterministic pseudo-random chroma, so failures reproduce. */
function chroma(seed: number): number[] {
  let state = seed
  return Array.from({ length: 12 }, () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return (state % 1000) / 1000 + 0.01
  })
}

/** A G major triad with a touch of B♭: major by a small, known amount. */
const NEAR_MAJOR = [0.2, 0.05, 0.6, 0.05, 0.1, 0.1, 0.25, 1, 0.05, 0.1, 0.35, 0.7]

describe("the major margin in detectKeyFromChroma", () => {
  it("is the plain K-S answer at 0: the best of the 24 correlations", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const values = chroma(seed)
      for (const profiles of ["temperley", "krumhansl"] as const) {
        const best = candidates(values, profiles).reduce((a, b) => (b.r > a.r ? b : a))
        expect(detectKeyFromChroma(values, profiles, 0)?.key).toBe(best.key)
      }
    }
  })

  it("lets a major key win only by more than the margin over the best minor one", () => {
    const all = candidates(NEAR_MAJOR, "temperley")
    const major = all.filter((c) => c.scale === "major").reduce((a, b) => (b.r > a.r ? b : a))
    const minor = all.filter((c) => c.scale === "minor").reduce((a, b) => (b.r > a.r ? b : a))
    const lead = major.r - minor.r

    expect(lead).toBeGreaterThan(0)
    expect(detectKeyFromChroma(NEAR_MAJOR, "temperley", 0)?.key).toBe(major.key)
    expect(detectKeyFromChroma(NEAR_MAJOR, "temperley", lead - 1e-6)?.key).toBe(major.key)
    expect(detectKeyFromChroma(NEAR_MAJOR, "temperley", lead + 1e-6)?.key).toBe(minor.key)
  })

  it("never changes a minor answer, whatever the margin", () => {
    let minors = 0
    for (let seed = 1; seed <= 200; seed += 1) {
      const values = chroma(seed)
      const plain = detectKeyFromChroma(values, "temperley", 0)
      if (plain?.scale !== "minor") continue
      minors += 1
      for (const margin of [0.01, 0.1, 0.5, 2]) {
        expect(detectKeyFromChroma(values, "temperley", margin)?.key).toBe(plain.key)
      }
    }
    expect(minors).toBeGreaterThan(20)
  })

  it("answers minor for every usable window once the margin exceeds any correlation gap", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      expect(detectKeyFromChroma(chroma(seed), "temperley", 2.5)?.scale).toBe("minor")
    }
  })

  it("keeps confidence as the raw correlation and reports the margin after the handicap", () => {
    const detected = detectKeyFromChroma(NEAR_MAJOR, "temperley", 0.5)!
    const raw = candidates(NEAR_MAJOR, "temperley").find((c) => c.key === detected.key)!.r

    expect(detected.confidence).toBeCloseTo(raw, 10)
    expect(detected.margin).toBeGreaterThanOrEqual(0)
  })

  it("refuses a margin that isn't a finite number ≥ 0, rather than reading it as 0", () => {
    for (const bad of [-0.01, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => detectKeyFromChroma(NEAR_MAJOR, "temperley", bad)).toThrow(RangeError)
      expect(() => detectKeyByVote([NEAR_MAJOR], "temperley", bad)).toThrow(RangeError)
    }
  })

  it("still returns null for a chroma with no information", () => {
    expect(detectKeyFromChroma(new Array(12).fill(0), "temperley", 0.1)).toBeNull()
    expect(detectKeyFromChroma([1, 2, 3], "temperley", 0.1)).toBeNull()
  })

  it("applies per window in the vote", () => {
    const voted = detectKeyByVote([NEAR_MAJOR, NEAR_MAJOR, chroma(7)], "temperley", 2.5)
    expect(voted?.scale).toBe("minor")
  })
})

describe("where the margin is set", () => {
  it("lives in DEFAULT_KEY_VARIANT, and the detector's default reads it from there", () => {
    expect(DEFAULT_MAJOR_MARGIN).toBe(DEFAULT_KEY_VARIANT.majorMargin)
    expect(detectKeyFromChroma(NEAR_MAJOR)?.key).toBe(
      detectKeyFromChroma(NEAR_MAJOR, DEFAULT_KEY_VARIANT.keyProfiles, DEFAULT_KEY_VARIANT.majorMargin)?.key
    )
  })
})

function row(file: string, traktorKey: string | null, segments: number[][], extra: Partial<ChromaRow> = {}): ChromaRow {
  return {
    file,
    traktorKey,
    error: null,
    keyByVariant: {},
    chromaByMethod: { wide: { chroma: segments[0] ?? [], segments } },
    ...extra,
  }
}

describe("calibrating the margin", () => {
  it("keeps the 715: no Factory Sounds, no acapellas, no unreadable or missing Traktor key, no errors", () => {
    expect(isMusicTrack(row("/MUSICA/_techno/a.mp3", "8m", []))).toBe(true)
    expect(isMusicTrack(row("/Traktor/Factory Sounds/loop.wav", "8m", []))).toBe(false)
    expect(isMusicTrack(row("/MUSICA/Acapellas/v.mp3", "8m", []))).toBe(false)
    expect(isMusicTrack(row("/MUSICA/_techno/a.mp3", null, []))).toBe(false)
    expect(isMusicTrack(row("/MUSICA/_techno/a.mp3", "nonsense", []))).toBe(false)
    expect(isMusicTrack(row("/MUSICA/_techno/a.mp3", "8m", [], { error: "decode" }))).toBe(false)
  })

  it("names the folder under MUSICA, or the parent folder elsewhere", () => {
    expect(folderOf("/Users/x/MUSICA/_hard_techno/2_hardtechno/t.mp3")).toBe("_hard_techno")
    expect(folderOf("/Volumes/USB/sets/t.mp3")).toBe("sets")
  })

  it("splits by file name only: stable, independent of the folder, about half and half", () => {
    expect(halfOf("/a/Track.mp3")).toBe(halfOf("/b/c/Track.mp3"))
    const names = Array.from({ length: 2000 }, (_, i) => `/MUSICA/x/track ${i}.mp3`)
    const tune = names.filter((name) => halfOf(name) === "tune").length
    expect(tune).toBeGreaterThan(900)
    expect(tune).toBeLessThan(1100)
  })

  it("turns any key into its parallel minor", () => {
    expect(parallelMinor("8A")).toBe("8A")
    expect(parallelMinor("11B")).toBe("8A") // A major → A minor
    expect(parallelMinor("G")).toBe("6A") // 9B → G minor
    expect(parallelMinor(null)).toBeNull()
  })

  it("tallies relations, tonic and the majors separately", () => {
    const rows = [row("/m/a", "8A", []), row("/m/b", "11B", []), row("/m/c", "8A", [])]
    const answers: Record<string, string> = { "/m/a": "8A", "/m/b": "8A", "/m/c": "11B" }
    const result = tally(rows, (r) => answers[r.file])

    expect(result.counts.exact).toBe(1)
    expect(result.counts.parallel).toBe(2)
    expect(result.tonic).toBe(3)
    expect(result.majors).toEqual({ n: 1, exact: 0 })
    expect(result.minors).toEqual({ n: 2, exact: 1 })
    expect(result.saidMinor).toBe(2)
  })

  it("picks the smallest margin among the best on the rows it is given", () => {
    const rows = [row("/m/a", "9B", [NEAR_MAJOR]), row("/m/b", "6A", [NEAR_MAJOR])]
    const chosen = chooseMargin(rows, MARGIN_GRID, (r, margin) => keyWithMargin(r, margin, "wide", "temperley"))

    expect(MARGIN_GRID[0]).toBe(0)
    expect(MARGIN_GRID.at(-1)).toBe(0.3)
    expect(chosen.curve).toHaveLength(MARGIN_GRID.length)
    expect(chosen.exact).toBe(Math.max(...chosen.curve.map((point) => point.exact)))
    expect(chosen.margin).toBe(chosen.curve.find((point) => point.exact === chosen.exact)!.margin)
  })

  it("runs the exact two-sided sign test", () => {
    expect(signTest(0, 0)).toBe(1)
    expect(signTest(1, 1)).toBe(1)
    expect(signTest(5, 0)).toBeCloseTo(0.0625, 10)
    expect(signTest(0, 10)).toBeCloseTo(2 / 1024, 10)
  })

  it("pairs two rules track by track", () => {
    const rows = [row("/m/a", "8A", []), row("/m/b", "6A", [])]
    const result = pairedExact(rows, () => "8A", () => "6A")
    expect(result).toMatchObject({ wins: 1, losses: 1, p: 1 })
  })
})

describe("measures that betting on the common mode can't move", () => {
  it("balanced agreement gives a rule that always says minor half its minor rate", () => {
    const rows = [row("/m/a", "8A", []), row("/m/b", "8A", []), row("/m/c", "11B", [])]
    const alwaysMinor = tally(rows, () => "8A")
    const perfect = tally(rows, (r) => r.traktorKey)

    expect(alwaysMinor.counts.exact).toBe(2)
    expect(balancedExact(alwaysMinor)).toBeCloseTo(0.5, 10)
    expect(balancedExact(perfect)).toBe(1)
  })

  it("AUC is 1 for a score that ranks every major above every minor, 0.5 for one that doesn't care", () => {
    const rows = [row("/m/a", "8A", []), row("/m/b", "6A", []), row("/m/c", "11B", []), row("/m/d", "9B", [])]
    const isMajor = (r: ChromaRow) => (r.traktorKey?.endsWith("B") ? 1 : 0)

    expect(majorAuc(rows, isMajor)).toBe(1)
    expect(majorAuc(rows, () => 0)).toBe(0.5)
    expect(majorAuc(rows, (r) => 1 - isMajor(r))).toBe(0)
  })

  it("the mode gap is the best major minus the best minor, window by window", () => {
    const all = candidates(NEAR_MAJOR, "temperley")
    const best = (scale: string) => Math.max(...all.filter((c) => c.scale === scale).map((c) => c.r))
    const gap = modeGap(row("/m/a", "9B", [NEAR_MAJOR, NEAR_MAJOR]), "wide", "temperley")!

    expect(gap).toBeCloseTo(best("major") - best("minor"), 10)
    expect(modeGap(row("/m/a", "9B", []), "hpss", "temperley")).toBeNull()
  })

  it("keyCandidates are the 24 correlations the detector ranks", () => {
    const values = chroma(42)
    const mine = candidates(values, "krumhansl")
    const theirs = keyCandidates(values, "krumhansl")!

    expect(theirs).toHaveLength(24)
    theirs.forEach((candidate, index) => {
      expect(candidate.key).toBe(mine[index].key)
      expect(candidate.confidence).toBeCloseTo(mine[index].r, 10)
    })
    expect(keyCandidates(new Array(12).fill(0))).toBeNull()
  })
})
