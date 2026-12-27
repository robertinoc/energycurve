import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { ImportSummary } from "@/components/playlists/import-summary"
import { importCoverage } from "@/lib/playlists/import-coverage"

const track = (bpm: number | null) => ({
  bpm,
  musicalKey: null,
  genre: null,
  energyScore: null,
  durationSeconds: 300,
})

function paint(
  bpms: Array<number | null>,
  extra: { locale?: "en" | "es"; neverHadTagEnergy?: boolean; importSource?: string } = {}
) {
  return renderToStaticMarkup(
    createElement(ImportSummary, {
      coverage: importCoverage(bpms.map(track)),
      importSource: extra.importSource ?? "rekordbox",
      locale: extra.locale ?? "en",
      playlistId: "p1",
      neverHadTagEnergy: extra.neverHadTagEnergy,
    })
  )
}

describe("an import with no energy in its tags", () => {
  it("says it isn't an error and counts what was used instead", () => {
    const html = paint([124, 126, null])

    expect(html).toContain("that is not an error")
    expect(html).toContain("BPM in 2")
    expect(html).toContain("position in the set in 1 (no BPM)")
    expect(html).not.toContain("lucide-triangle-alert")
  })

  it("names only the fallback that was actually used", () => {
    expect(paint([124, 126])).not.toContain("position in the set")
    expect(paint([null, null])).not.toContain("BPM in")
  })

  it("leads to the table first and the tags guide second", () => {
    const html = paint([124], { locale: "es" })
    const table = html.indexOf('href="/dashboard/playlists/p1#energy"')

    expect(table).toBeGreaterThan(-1)
    expect(html.indexOf('href="/es/')).toBeGreaterThan(table)
    expect(html).toContain("Cargar tu energía en la tabla")
  })

  it("is one short line once the account has read it", () => {
    const html = paint([124, null], { neverHadTagEnergy: true })

    expect(html).toContain("No energy in these tags either")
    expect(html).not.toContain("that is not an error")
    expect(html).toContain("#energy")
  })

  it("also offers the table for a format that can't carry energy", () => {
    expect(paint([null], { importSource: "m3u8" })).toContain("#energy")
  })
})
