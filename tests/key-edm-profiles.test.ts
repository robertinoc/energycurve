import { describe, expect, it } from "vitest"

import { CHROMA_METHODS } from "@/lib/audio/analysis-types"
import {
  detectKeyByVote,
  detectKeyFromChroma,
  detectKeysByVariant,
  keyCandidates,
  KEY_PROFILES,
} from "@/lib/audio/key-detection"
import { keyWithMargin, modeGap, type ChromaRow } from "@/lib/audio/key-margin-calibration"
import {
  deriveProfiles,
  gateProfile,
  gateProfiles,
  loadChromaRows,
  normalizeToMax,
  rotateToTonic,
  tonicOf,
} from "@/lib/audio/key-profile-derivation"

/**
 * Option C: profiles derived from a library's chroma, given to the detector by
 * value. docs/key-accuracy-edm-profiles-2026-12-16.md has the measurement.
 */

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

/** A chroma with index 0 = C, built from a tonic-based profile. */
function chromaFor(profile: readonly number[], tonic: number): number[] {
  return NAMES.map((_, pitchClass) => profile[(pitchClass - tonic + 12) % 12])
}

/** A deterministic pseudo-random chroma, so failures reproduce. */
function noise(seed: number): number[] {
  let state = seed
  return Array.from({ length: 12 }, () => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return (state % 1000) / 1000 + 0.01
  })
}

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

const MAJOR = KEY_PROFILES.temperley.major
const MINOR = KEY_PROFILES.temperley.minor

describe("tonicOf: Traktor's key as a tonic and a mode", () => {
  it("reads musical keys", () => {
    expect(tonicOf("C")).toEqual({ tonic: 0, scale: "major" })
    expect(tonicOf("Am")).toEqual({ tonic: 9, scale: "minor" })
    expect(tonicOf("F#m")).toEqual({ tonic: 6, scale: "minor" })
    expect(tonicOf("Bb")).toEqual({ tonic: 10, scale: "major" })
  })

  it("gives every one of the 24 keys its own tonic", () => {
    for (const [tonic, name] of NAMES.entries()) {
      expect(tonicOf(name)).toEqual({ tonic, scale: "major" })
      expect(tonicOf(`${name}m`)).toEqual({ tonic, scale: "minor" })
    }
  })

  it("is null when there is no key", () => {
    expect(tonicOf(null)).toBeNull()
    expect(tonicOf("not a key")).toBeNull()
  })
})

describe("rotateToTonic", () => {
  it("puts the tonic at index 0", () => {
    const chroma = NAMES.map((_, index) => index)
    expect(rotateToTonic(chroma, 9)).toEqual([9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(rotateToTonic(chroma, 0)).toEqual(chroma)
  })

  it("undoes the transposition that built a chroma", () => {
    for (let tonic = 0; tonic < 12; tonic += 1) {
      expect(rotateToTonic(chromaFor(MINOR, tonic), tonic)).toEqual([...MINOR])
    }
  })

  it("refuses a vector that isn't 12 values", () => {
    expect(() => rotateToTonic([1, 2, 3], 0)).toThrow(RangeError)
  })
})

describe("normalizeToMax", () => {
  it("scales the largest weight to 1", () => {
    expect(normalizeToMax([2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4])).toEqual([0.5, 0.25, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1])
  })

  it("is null on silence, NaN or a wrong length", () => {
    expect(normalizeToMax(Array(12).fill(0))).toBeNull()
    expect(normalizeToMax([...Array(11).fill(1), Number.NaN])).toBeNull()
    expect(normalizeToMax([1, 2])).toBeNull()
  })
})

describe("deriveProfiles", () => {
  const rows = [
    row("/m/a.mp3", "Am", [chromaFor(MINOR, 9), chromaFor(MINOR, 9)]),
    row("/m/b.mp3", "F#m", [chromaFor(MINOR, 6)]),
    row("/m/c.mp3", "G", [chromaFor(MAJOR, 7)]),
    row("/m/d.mp3", "Eb", [chromaFor(MAJOR, 3)]),
  ]

  it("recovers the profile its tracks were built from, in any key", () => {
    const derived = deriveProfiles(rows, "wide", "median")
    const scale = (profile: readonly number[]) => normalizeToMax(profile) ?? []
    for (const [index, value] of scale(MINOR).entries()) {
      expect(derived.minor[index]).toBeCloseTo(value, 10)
    }
    for (const [index, value] of scale(MAJOR).entries()) {
      expect(derived.major[index]).toBeCloseTo(value, 10)
    }
    expect(derived.tracks).toEqual({ major: 2, minor: 2 })
  })

  it("counts each track once, however many windows it has", () => {
    const loud = row("/m/e.mp3", "Am", Array.from({ length: 9 }, () => chromaFor(MINOR, 9)))
    const odd = row("/m/f.mp3", "Am", [rotateToTonic(noise(7), 3)])
    const mean = deriveProfiles([loud, odd, ...rows.slice(2)], "wide", "mean")
    const reference = deriveProfiles(
      [row("/m/e.mp3", "Am", [chromaFor(MINOR, 9)]), odd, ...rows.slice(2)],
      "wide",
      "mean"
    )
    for (const [index, value] of reference.minor.entries()) {
      expect(mean.minor[index]).toBeCloseTo(value, 12)
    }
  })

  it("uses the median weight by weight, so one odd track can't move it", () => {
    const odd = row("/m/z.mp3", "Am", [Array(12).fill(1)])
    const derived = deriveProfiles([...rows, row("/m/y.mp3", "Am", [chromaFor(MINOR, 9)]), odd], "wide", "median")
    const scaled = normalizeToMax(MINOR) ?? []
    for (const [index, value] of scaled.entries()) {
      expect(derived.minor[index]).toBeCloseTo(value, 10)
    }
  })

  it("skips rows that aren't music tracks or have no chroma", () => {
    const derived = deriveProfiles(
      [
        ...rows,
        row("/m/Factory Sounds/loop.wav", "Am", [Array(12).fill(1)]),
        row("/m/Acapellas/vox.mp3", "Am", [Array(12).fill(1)]),
        row("/m/broken.mp3", "Am", [Array(12).fill(1)], { error: "decode failed" }),
        row("/m/nokey.mp3", null, [Array(12).fill(1)]),
        row("/m/nochroma.mp3", "Am", [], { chromaByMethod: {} }),
      ],
      "wide",
      "median"
    )
    expect(derived.tracks).toEqual({ major: 2, minor: 2 })
  })

  it("refuses to invent a mode it has no tracks for", () => {
    expect(() => deriveProfiles(rows.slice(0, 2), "wide", "mean")).toThrow(RangeError)
  })
})

describe("gateProfile", () => {
  it("zeroes the four lowest weights and never the tonic", () => {
    const profile = [0.01, 0.9, 0.2, 0.05, 0.8, 0.7, 0.1, 1, 0.3, 0.6, 0.15, 0.5]
    expect(gateProfile(profile)).toEqual([0.01, 0.9, 0, 0, 0.8, 0.7, 0, 1, 0.3, 0.6, 0, 0.5])
  })

  it("gates both modes", () => {
    const gated = gateProfiles(KEY_PROFILES.temperley)
    expect(gated.major.filter((value) => value === 0)).toHaveLength(4)
    expect(gated.minor.filter((value) => value === 0)).toHaveLength(4)
  })
})

describe("loadChromaRows", () => {
  const good = row("/m/a.mp3", "Am", [chromaFor(MINOR, 9)])

  it("keeps the music rows with chroma", () => {
    const loaded = loadChromaRows({ rows: [good, row("/m/Factory Sounds/x.wav", "Am", [[1]])] }, "wide")
    expect(loaded.map((r) => r.file)).toEqual(["/m/a.mp3"])
  })

  it("fails loudly on a run without --chroma", () => {
    const bare = { ...good, chromaByMethod: undefined }
    expect(() => loadChromaRows({ rows: [bare] }, "wide")).toThrow(/--chroma/)
    expect(() => loadChromaRows({ rows: [good] }, "meyda")).toThrow(/meyda/)
  })

  it("fails on something that isn't the harness's JSON", () => {
    expect(() => loadChromaRows([], "wide")).toThrow(TypeError)
    expect(() => loadChromaRows(null, "wide")).toThrow(TypeError)
    expect(() => loadChromaRows({ rows: [] }, "wide")).toThrow(TypeError)
  })
})

describe("the detector with a pair of profiles given by value", () => {
  it("answers exactly as the named set when given the same numbers", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const chroma = noise(seed)
      for (const name of ["krumhansl", "temperley"] as const) {
        const pair = { major: [...KEY_PROFILES[name].major], minor: [...KEY_PROFILES[name].minor] }
        expect(keyCandidates(chroma, pair)).toEqual(keyCandidates(chroma, name))
        expect(detectKeyFromChroma(chroma, pair, 0.05)).toEqual(detectKeyFromChroma(chroma, name, 0.05))
      }
    }
    const segments = [noise(1), noise(2), noise(3)]
    expect(detectKeyByVote(segments, { ...KEY_PROFILES.temperley })).toEqual(detectKeyByVote(segments, "temperley"))
  })

  it("finds the key a derived profile was built for", () => {
    const derived = deriveProfiles(
      [
        row("/m/a.mp3", "Am", [chromaFor(MINOR, 9)]),
        row("/m/c.mp3", "G", [chromaFor(MAJOR, 7)]),
      ],
      "wide",
      "mean"
    )
    expect(detectKeyFromChroma(chromaFor(MINOR, 2), derived)?.key).toBe("Dm")
    expect(detectKeyFromChroma(chromaFor(MAJOR, 10), derived)?.key).toBe("A#")
  })

  it("flows through the calibration helpers", () => {
    const track = row("/m/a.mp3", "Am", [chromaFor(MINOR, 9), chromaFor(MINOR, 9)])
    expect(keyWithMargin(track, 0, "wide", { ...KEY_PROFILES.temperley })).toBe(keyWithMargin(track, 0, "wide", "temperley"))
    expect(modeGap(track, "wide", { ...KEY_PROFILES.temperley })).toBe(modeGap(track, "wide", "temperley"))
  })

  it("refuses a profile without 12 finite weights", () => {
    expect(() => keyCandidates(noise(1), { major: [1, 2, 3], minor: [...MINOR] })).toThrow(RangeError)
    expect(() => keyCandidates(noise(1), { major: [...MAJOR], minor: [...MINOR.slice(0, 11), Number.NaN] })).toThrow(
      RangeError
    )
  })

  it("leaves the product's matrix alone: still two profile sets per chroma method", () => {
    expect(Object.keys(KEY_PROFILES)).toEqual(["krumhansl", "temperley"])
    const variants = Object.fromEntries(
      CHROMA_METHODS.map((method) => [method, { chroma: noise(3), chromaSegments: [] }])
    ) as unknown as Parameters<typeof detectKeysByVariant>[0]
    expect(Object.keys(detectKeysByVariant(variants))).toHaveLength(CHROMA_METHODS.length * 2)
  })
})
