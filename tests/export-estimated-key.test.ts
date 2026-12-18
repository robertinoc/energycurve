import { describe, expect, it } from "vitest"

import {
  serializePlaylist,
  type ExportPlaylist,
  type ExportTrack,
} from "@/lib/playlists/export"
import { isEstimatedKey } from "@/lib/playlists/key-source"
import { parseCsv } from "@/lib/playlists/parse-csv"
import { parseRekordbox } from "@/lib/playlists/parse-rekordbox"
import { parseTraktor } from "@/lib/playlists/parse-traktor"

/**
 * Robertino's decision of 17/12/2026 (PR 2, point 4): a key our detector
 * estimated never goes into a file meant for the DJ's library. The Rekordbox
 * XML and the Traktor NML leave it empty; the CSV shows it, marked as an
 * estimate. A null source (rows from before 0037) exports as it always did.
 */

function track(overrides: Partial<ExportTrack> = {}): ExportTrack {
  return {
    position: 1,
    artist: "Mira Phase",
    name: "Peak Freq",
    bpm: 128,
    energyScore: 7,
    sourceUri: null,
    musicalKey: "8A",
    musicalKeySource: null,
    genre: "Techno",
    comment: null,
    durationSeconds: 300,
    ...overrides,
  }
}

function playlist(tracks: ExportTrack[]): ExportPlaylist {
  return { name: "Friday", importSource: null, tracks }
}

const DETECTED = track({ musicalKeySource: "detected" })
const IMPORTED = track({ musicalKeySource: "import", name: "Intro Bloom", position: 2 })
const UNKNOWN = track({ musicalKeySource: null, name: "Old Row", position: 3 })

describe("isEstimatedKey", () => {
  it("is true only for a detected key", () => {
    expect(isEstimatedKey("detected")).toBe(true)

    for (const source of ["import", "file_tag", "lookup", "manual", null, undefined]) {
      expect(isEstimatedKey(source)).toBe(false)
    }
  })
})

describe("Rekordbox XML", () => {
  const xml = serializePlaylist("rekordbox", playlist([DETECTED, IMPORTED, UNKNOWN]))

  it("leaves the key empty for a detected key", () => {
    const peak = xml.split("\n").find((line) => line.includes('Name="Peak Freq"'))

    expect(peak).toBeDefined()
    expect(peak).not.toContain("Tonality")
  })

  it("keeps it for an imported key and for a null source", () => {
    const keys = parseRekordbox(xml).tracks.map((parsed) => [parsed.name, parsed.key])

    expect(keys).toEqual([
      ["Peak Freq", null],
      ["Intro Bloom", "8A"],
      ["Old Row", "8A"],
    ])
  })
})

describe("Traktor NML", () => {
  const nml = serializePlaylist("traktor", playlist([DETECTED, IMPORTED, UNKNOWN]))

  it("writes neither INFO KEY nor MUSICAL_KEY for a detected key", () => {
    const entry = nml.slice(nml.indexOf('TITLE="Peak Freq"'), nml.indexOf("</ENTRY>"))

    expect(entry).not.toContain("KEY=")
    expect(entry).not.toContain("MUSICAL_KEY")
  })

  it("keeps it for an imported key and for a null source", () => {
    const keys = parseTraktor(nml).tracks.map((parsed) => [parsed.name, parsed.key])

    expect(keys[0]?.[1]).toBeNull()
    expect(keys[1]?.[1]).not.toBeNull()
    expect(keys[2]?.[1]).not.toBeNull()
  })
})

describe("CSV", () => {
  const csv = serializePlaylist("csv", playlist([DETECTED, IMPORTED, UNKNOWN]))
  const lines = csv.trimEnd().split("\r\n")

  it("shows the detected key and marks it as estimated", () => {
    expect(lines[0]?.endsWith(",Key Estimated")).toBe(true)
    expect(lines[1]).toContain('"8A"')
    expect(lines[1]?.endsWith(",yes")).toBe(true)
    expect(lines[2]?.endsWith(",")).toBe(true)
    expect(lines[3]?.endsWith(",")).toBe(true)
  })

  it("round-trips: re-importing keeps the estimate an estimate", () => {
    const parsed = parseCsv(csv).tracks

    expect(parsed.map((row) => [row.key, row.keyEstimated])).toEqual([
      ["8A", true],
      ["8A", false],
      ["8A", false],
    ])
  })
})
