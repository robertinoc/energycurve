/**
 * The key-accuracy measurement: error classification, the NML reader, the
 * summary maths, the WAV reader, and the CLI end to end where the machine can
 * decode (afconvert is macOS-only, so CI runs everything but that last case).
 */

import { execFileSync, spawnSync } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import {
  CHROMA_METHODS,
  DEFAULT_CHROMA_METHOD,
  DEFAULT_KEY_VARIANT,
  DEFAULT_KEY_VARIANT_ID,
  type ChromaMethod,
  type ChromaVariant,
} from "@/lib/audio/analysis-types"
import {
  KEY_RELATIONS,
  classifyKeyRelation,
  compareReferences,
  formatKeyAccuracyTable,
  nmlLocationToPaths,
  readNmlReferences,
  summarizeKeyAccuracy,
  type KeyAccuracyRow,
  type KeyRelation,
} from "@/lib/audio/key-accuracy"
import {
  DEFAULT_KEY_PROFILES,
  KEY_PROFILES,
  detectKeyByVote,
  detectKeysByVariant,
} from "@/lib/audio/key-detection"
import { detectKeysOffline } from "@/lib/audio/offline-keys"
import { decodeWav, encodeWav16 } from "@/lib/audio/wav"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const SCRIPT = path.join(ROOT, "scripts/key-accuracy.mjs")

const CAMELOT = Array.from({ length: 12 }, (_, index) => index + 1).flatMap(
  (num) => [`${num}A`, `${num}B`]
)

describe("classifyKeyRelation", () => {
  it.each([
    ["Am", "8A", "exact"],
    ["Am", "1m", "exact"], // Open Key, Traktor's notation
    ["D#m", "Ebm", "exact"],
    ["Am", "C", "relative"],
    ["8B", "8A", "relative"],
    ["Am", "Em", "fifth"],
    ["Am", "Dm", "fifth"],
    ["12A", "1A", "fifth"], // across the wheel's seam
    ["Am", "A", "parallel"],
    ["Bm", "B", "parallel"], // 10A ↔ 1B, across the seam
    ["C", "Cm", "parallel"],
    ["Am", "G", "other"], // a fifth plus a mode change is not "fifth"
    ["Am", "Bbm", "other"],
  ] as const)("%s against %s is %s", (detected, reference, expected) => {
    expect(classifyKeyRelation(detected, reference)).toBe(expected)
  })

  it("is null when either side isn't a key", () => {
    expect(classifyKeyRelation(null, "8A")).toBeNull()
    expect(classifyKeyRelation("Am", "")).toBeNull()
    expect(classifyKeyRelation("Am", "not a key")).toBeNull()
  })

  it("gives every reference 1 exact, 1 relative, 2 fifths, 1 parallel and 19 others", () => {
    for (const reference of CAMELOT) {
      const counts = Object.fromEntries(
        KEY_RELATIONS.map((relation) => [relation, 0])
      ) as Record<KeyRelation, number>
      for (const detected of CAMELOT) {
        counts[classifyKeyRelation(detected, reference)!] += 1
      }
      expect(counts).toEqual({
        exact: 1,
        relative: 1,
        fifth: 2,
        parallel: 1,
        other: 19,
      })
    }
  })

  it("is symmetric", () => {
    for (const a of CAMELOT) {
      for (const b of CAMELOT) {
        expect(classifyKeyRelation(a, b)).toBe(classifyKeyRelation(b, a))
      }
    }
  })
})

const NML = `<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<NML VERSION="20"><HEAD COMPANY="www.native-instruments.com" PROGRAM="Traktor"></HEAD>
<COLLECTION ENTRIES="3">
<ENTRY TITLE="One" ARTIST="A"><LOCATION DIR="/:Users/:dj/:Music/:" FILE="one.mp3" VOLUME="Macintosh HD"></LOCATION>
<INFO KEY="1m"></INFO><MUSICAL_KEY VALUE="21"></MUSICAL_KEY></ENTRY>
<ENTRY TITLE="Two" ARTIST="B"><LOCATION DIR="/:Sets/:" FILE="two &amp; more.flac" VOLUME="USB"></LOCATION>
<INFO></INFO><MUSICAL_KEY VALUE="0"></MUSICAL_KEY></ENTRY>
<ENTRY TITLE="Three" ARTIST="C"><LOCATION DIR="/:x/:" FILE="three.wav" VOLUME="Macintosh HD"></LOCATION>
<INFO KEY="Em"></INFO></ENTRY>
</COLLECTION></NML>`

describe("readNmlReferences", () => {
  it("reads both of Traktor's keys and where each file is", () => {
    const references = readNmlReferences(NML)

    expect(references).toHaveLength(3)
    expect(references[0]).toMatchObject({
      artist: "A",
      title: "One",
      // VALUE 21 = minor, pitch class 9 = A minor = Open Key 1m.
      traktorKey: "1m",
      textKey: "1m",
      paths: ["/Users/dj/Music/one.mp3", "/Volumes/Macintosh HD/Users/dj/Music/one.mp3"],
    })
    expect(references[1]).toMatchObject({
      traktorKey: "1d", // VALUE 0 = C major
      textKey: null,
      paths: ["/Sets/two & more.flac", "/Volumes/USB/Sets/two & more.flac"],
    })
    // A track Traktor never analysed has a text key and no Traktor key.
    expect(references[2]).toMatchObject({ traktorKey: null, textKey: "Em" })
  })

  it("refuses what the import refuses, and what isn't an NML", () => {
    expect(() =>
      readNmlReferences(`<!DOCTYPE x [<!ENTITY a "b">]><NML></NML>`)
    ).toThrow(/refuse/)
    expect(() => readNmlReferences("<DJ_PLAYLISTS></DJ_PLAYLISTS>")).toThrow(
      /Not a Traktor NML/
    )
  })

  it("maps a location with no volume to one path", () => {
    expect(nmlLocationToPaths("", "/:a/:", "b.mp3")).toEqual(["/a/b.mp3"])
  })
})

function row(partial: Partial<KeyAccuracyRow>): KeyAccuracyRow {
  return {
    file: "f",
    traktorKey: null,
    tagKey: null,
    keyByVariant: {},
    error: null,
    ...partial,
  }
}

describe("summarizeKeyAccuracy", () => {
  const rows = [
    row({ traktorKey: "1m", keyByVariant: { "meyda|krumhansl": "Am", "hpss|krumhansl": "C" } }),
    row({ traktorKey: "2m", keyByVariant: { "meyda|krumhansl": "Am", "hpss|krumhansl": "Em" } }),
    row({ traktorKey: "3m", keyByVariant: { "meyda|krumhansl": null, "hpss|krumhansl": "B" } }),
    // No reference: counted as unlabelled, still counted for concentration.
    row({ keyByVariant: { "meyda|krumhansl": "Am", "hpss|krumhansl": "Am" } }),
    // A reference that isn't a key is unlabelled too.
    row({ traktorKey: "??", keyByVariant: { "meyda|krumhansl": "Am", "hpss|krumhansl": "G" } }),
    // A failed file is left out entirely.
    row({ traktorKey: "1m", error: "decode failed" }),
  ]

  it("counts each relation against comparable files only", () => {
    const [hpss, meyda] = summarizeKeyAccuracy(rows, "traktor")

    // hpss: C vs Am relative, Em vs Em exact, B vs Bm parallel.
    expect(hpss).toMatchObject({
      variant: "hpss|krumhansl",
      chroma: "hpss",
      profiles: "krumhansl",
      comparable: 3,
      unlabelled: 2,
      noAnswer: 0,
      counts: { exact: 1, relative: 1, fifth: 0, parallel: 1, other: 0 },
    })
    // meyda: Am vs Am exact, Am vs Em fifth, no answer on the third.
    expect(meyda).toMatchObject({
      comparable: 3,
      unlabelled: 2,
      noAnswer: 1,
      counts: { exact: 1, relative: 0, fifth: 1, parallel: 0, other: 0 },
      distinctKeys: 1,
      topKey: { key: "8A", count: 4 },
    })
  })

  it("reads the other reference when asked", () => {
    const [summary] = summarizeKeyAccuracy(
      [row({ tagKey: "Am", traktorKey: "Em", keyByVariant: { "meyda|krumhansl": "Am" } })],
      "tag"
    )
    expect(summary.counts.exact).toBe(1)
  })

  it("orders by exact rate, then by name", () => {
    const order = summarizeKeyAccuracy(
      [
        row({
          traktorKey: "1m",
          keyByVariant: { "b|x": "Am", "a|x": "Am", "c|x": "C" },
        }),
      ],
      "traktor"
    ).map((summary) => summary.variant)

    expect(order).toEqual(["a|x", "b|x", "c|x"])
  })

  it("formats a Markdown table with one row per variant", () => {
    const table = formatKeyAccuracyTable(summarizeKeyAccuracy(rows, "traktor"))
    const lines = table.split("\n")

    expect(lines[0]).toMatch(/^\| Variant \| Exact \| Relative \| Fifth \| Parallel \| Other \|/)
    expect(lines).toHaveLength(4)
    expect(table).toContain("| meyda + krumhansl | **1/3 (33%)** |")
  })

  it("marks the product's default variant, and only that one", () => {
    const table = formatKeyAccuracyTable(
      summarizeKeyAccuracy(
        [
          row({
            traktorKey: "1m",
            keyByVariant: { "wide|temperley": "Am", "meyda|krumhansl": "C" },
          }),
        ],
        "traktor"
      )
    )

    expect(table).toContain("| wide + temperley (default) | **1/1 (100%)** |")
    expect(table).toContain("| meyda + krumhansl | **0/1 (0%)** |")
    expect(table.match(/\(default\)/g)).toHaveLength(1)
  })
})

describe("the default key variant", () => {
  // Decided by Robertino on 8 Dec 2026, on docs/key-accuracy-2026-12-07.md:
  // 35 % against Traktor on 715 tracks, where meyda + krumhansl got 27 %.
  // Moving it again needs a new measurement and a new decision, not an edit.
  it("is wide + temperley", () => {
    expect(DEFAULT_KEY_VARIANT).toEqual({
      chromaMethod: "wide",
      keyProfiles: "temperley",
      majorMargin: 0,
    })
    expect(DEFAULT_KEY_VARIANT_ID).toBe("wide|temperley")
  })

  it("is the one place both halves come from", () => {
    expect(DEFAULT_CHROMA_METHOD).toBe(DEFAULT_KEY_VARIANT.chromaMethod)
    expect(DEFAULT_KEY_PROFILES).toBe(DEFAULT_KEY_VARIANT.keyProfiles)
  })

  it("gives users the key the report's default row measures", () => {
    // Each chroma method reads as a different triad, so a wiring slip — the
    // product reading another method or profile than the report marks — shows
    // up as a different key rather than a coincidence.
    const triads: Record<ChromaMethod, number[]> = {
      meyda: [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], // C
      banded: [0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], // D
      "banded-tuned": [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1], // E
      wide: [1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0], // Am
      hpss: [0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0], // Dm
    }
    const variants = Object.fromEntries(
      CHROMA_METHODS.map((method) => [
        method,
        { chroma: triads[method], chromaSegments: [triads[method]] },
      ])
    ) as unknown as Record<ChromaMethod, ChromaVariant>

    // What analyze-track.ts does: the worker copies the default method's chroma
    // into `features`, and the vote runs with the default profiles.
    const surfaced = variants[DEFAULT_CHROMA_METHOD]
    const userKey = detectKeyByVote(surfaced.chromaSegments)?.key

    expect(userKey).toBe("Am")
    expect(detectKeysByVariant(variants)[DEFAULT_KEY_VARIANT_ID]).toBe(userKey)
  })
})

describe("compareReferences", () => {
  it("classifies the tag against Traktor where a file has both", () => {
    const result = compareReferences([
      row({ traktorKey: "1m", tagKey: "Am" }),
      row({ traktorKey: "1m", tagKey: "C" }),
      row({ traktorKey: "1m" }),
      row({ tagKey: "Am" }),
    ])

    expect(result.both).toBe(2)
    expect(result.counts).toMatchObject({ exact: 1, relative: 1 })
  })
})

describe("decodeWav", () => {
  it("round-trips 16-bit PCM", () => {
    const left = Float32Array.from([0, 0.5, -0.5, 1, -1])
    const right = Float32Array.from([0.25, -0.25, 0, 0.75, -0.75])
    const decoded = decodeWav(encodeWav16([left, right], 22_050))

    expect(decoded.sampleRate).toBe(22_050)
    expect(decoded.channels).toHaveLength(2)
    decoded.channels.forEach((channel, index) => {
      const source = index === 0 ? left : right
      source.forEach((value, frame) =>
        expect(channel[frame]).toBeCloseTo(value, 3)
      )
    })
  })

  it("reads 32-bit float, the format the script asks afconvert for", () => {
    const samples = [0.125, -0.75, 0.5]
    const bytes = new Uint8Array(44 + samples.length * 4)
    const view = new DataView(bytes.buffer)
    const ascii = (offset: number, text: string) =>
      [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
    ascii(0, "RIFF")
    view.setUint32(4, bytes.length - 8, true)
    ascii(8, "WAVE")
    ascii(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 3, true) // IEEE float
    view.setUint16(22, 1, true)
    view.setUint32(24, 48_000, true)
    view.setUint32(28, 48_000 * 4, true)
    view.setUint16(32, 4, true)
    view.setUint16(34, 32, true)
    ascii(36, "data")
    view.setUint32(40, samples.length * 4, true)
    samples.forEach((value, index) => view.setFloat32(44 + index * 4, value, true))

    const decoded = decodeWav(bytes)
    expect(decoded.sampleRate).toBe(48_000)
    expect(Array.from(decoded.channels[0])).toEqual(samples)
  })

  it("refuses what isn't a WAV", () => {
    expect(() => decodeWav(new Uint8Array(64))).toThrow(/RIFF/)
  })
})

/** A sustained A-minor triad over a low A, long enough for three windows. */
function aMinorTriad(seconds: number, sampleRate: number) {
  const samples = new Float32Array(Math.round(seconds * sampleRate))
  const tones = [110, 220, 261.63, 329.63, 440]
  for (let index = 0; index < samples.length; index += 1) {
    const t = index / sampleRate
    samples[index] =
      tones.reduce((sum, hz) => sum + Math.sin(2 * Math.PI * hz * t), 0) * 0.1
  }
  return samples
}

describe("detectKeysOffline", () => {
  it("answers for every chroma method × profile set, as the browser records it", async () => {
    const rate = 22_050
    const signal = aMinorTriad(90, rate)
    const keys = await detectKeysOffline([signal], rate)

    const expected = CHROMA_METHODS.flatMap((method) =>
      Object.keys(KEY_PROFILES).map((profiles) => `${method}|${profiles}`)
    )
    expect(Object.keys(keys).sort()).toEqual(expected.sort())
    // Every answer is a key the classifier can read. Not asserted: that each is
    // A minor. Temperley's minor profile weighs the fifth over the tonic, and
    // some variants put this triad a fifth away — which is the measurement's
    // business, not a unit test's.
    for (const detected of Object.values(keys)) {
      expect(classifyKeyRelation(detected, "Am")).not.toBeNull()
    }
    expect(classifyKeyRelation(keys["meyda|krumhansl"], "Am")).toBe("exact")
  }, 60_000)
})

describe("scripts/key-accuracy.mjs", () => {
  it("exits 2 with usage when given nothing to measure", () => {
    const result = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" })

    expect(result.status).toBe(2)
    expect(result.stderr).toContain("Usage:")
  })

  const hasAfconvert =
    spawnSync("afconvert", ["-h"], { encoding: "utf8" }).error === undefined

  it.skipIf(!hasAfconvert)(
    "measures a WAV listed in an NML once, and leaves the file untouched",
    () => {
      const dir = mkdtempSync(path.join(tmpdir(), "key-accuracy-test-"))
      try {
        const rate = 22_050
        const file = path.join(dir, "triad.wav")
        writeFileSync(file, encodeWav16([aMinorTriad(60, rate)], rate))
        // A second copy in another folder, as a library keeps one per set.
        mkdirSync(path.join(dir, "copy"))
        copyFileSync(file, path.join(dir, "copy", "triad.wav"))
        const before = readFileSync(file)

        const dirParts = dir.split("/").filter(Boolean)
        const nml = path.join(dir, "set.nml")
        writeFileSync(
          nml,
          `<?xml version="1.0"?><NML VERSION="20"><COLLECTION ENTRIES="1">` +
            `<ENTRY TITLE="Triad" ARTIST="Test"><LOCATION DIR="/:${dirParts.join("/:")}/:" FILE="triad.wav" VOLUME=""></LOCATION>` +
            `<MUSICAL_KEY VALUE="21"></MUSICAL_KEY></ENTRY>` +
            `<ENTRY TITLE="Triad" ARTIST="Test"><LOCATION DIR="/:${dirParts.join("/:")}/:copy/:" FILE="triad.wav" VOLUME=""></LOCATION>` +
            `<MUSICAL_KEY VALUE="21"></MUSICAL_KEY></ENTRY></COLLECTION></NML>`
        )

        const json = path.join(dir, "rows.json")
        const output = execFileSync(
          process.execPath,
          [SCRIPT, "--nml", nml, "--rate", String(rate), "--json", json],
          { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
        )

        expect(output).toContain(
          "Files: 1 analysed (1 ok, 0 failed); 1 duplicate copies skipped"
        )
        expect(output).toContain("## Against Traktor's key (NML MUSICAL_KEY)")
        expect(output.match(/^\| \S+ \+ \S+(?: \(default\))? \|/gm)).toHaveLength(10)
        expect(output).toContain("Product default: wide + temperley")
        expect(output.match(/^\| wide \+ temperley \(default\) \|/gm)).toHaveLength(1)

        const written = JSON.parse(readFileSync(json, "utf8")) as {
          rows: KeyAccuracyRow[]
        }
        expect(written.rows[0]).toMatchObject({ traktorKey: "1m", error: null })
        expect(Object.keys(written.rows[0].keyByVariant)).toHaveLength(10)

        // Read-only: the measured file is byte-for-byte what it was.
        expect(readFileSync(file).equals(before)).toBe(true)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    },
    120_000
  )
})
