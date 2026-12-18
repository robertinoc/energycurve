import { readFileSync } from "node:fs"
import { join } from "node:path"

import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { TransitionList } from "@/components/playlists/transition-list"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { rateTransitions, type TransitionTrack } from "@/lib/engine/transitions"
import {
  HARMONIC_LEVELS,
  HARMONIC_TRANSITION_TABLE,
  type HarmonicLevel,
} from "@/lib/music/harmonic-transitions"

/**
 * Banco J2.2: the eight level names are the ones in section 2.2 of Jordi's
 * file.
 *
 * The file itself is not in the repo; its column names are, transcribed in
 * docs/feedback-2026-09-16-jordi-harmony-table.md («| Column | From A minor |
 * Shift |»). This reads them from there, not from a list written here, and
 * checks the reason the transitions list prints for every move of the 8A row.
 * The row asked a person to open a set with 8A→5A, 8A→11B and 8A→3A and read
 * the reason; the three sentences it expected are pinned verbatim below.
 */

const T = DASHBOARD_COPY.transitions

/** The column names as the feedback doc transcribes them, in table order. */
function jordiColumnNames(): string[] {
  const doc = readFileSync(
    join(process.cwd(), "docs", "feedback-2026-09-16-jordi-harmony-table.md"),
    "utf8"
  )
  const lines = doc.split("\n")
  const header = lines.findIndex((line) => /^\| Column \| From A minor \| Shift \|/.test(line))
  expect(header, "the column table in the feedback doc").toBeGreaterThan(-1)

  const names: string[] = []
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith("|")) break
    names.push(line.split("|")[1].trim())
  }
  return names
}

/** His file writes the drops with a minus sign; the app with a hyphen. Same name. */
const normalise = (name: string) => name.replace(/\u2212/g, "-").toLowerCase()

/** The 8A row's targets for one level, primary first, without the parentheses. */
function targets(level: HarmonicLevel): { code: string; secondary: boolean }[] {
  return HARMONIC_TRANSITION_TABLE["8A"][level].map((cell) => ({
    code: cell.replace(/[()]/g, ""),
    secondary: cell.startsWith("("),
  }))
}

/**
 * The reason line the transitions list prints for 8A → `to`. The energy jumps
 * past any genre's comfort so that even the smooth levels (+ and −) are listed:
 * the list only shows the mixes that need a second look.
 */
function reasonFor(to: string, locale: SiteLocale): string {
  const track = (position: number, camelot: string, energy: number): TransitionTrack => ({
    id: `t${position}`,
    position,
    artist: "A",
    name: `Track ${position}`,
    camelot,
    energy,
    bpm: 124,
  })
  const transitions = rateTransitions([track(1, "8A", 2), track(2, to, 9)], "house")
  const html = renderToStaticMarkup(createElement(TransitionList, { transitions, locale }))
  // The reason is the last span of the row; strip tags and read the text.
  const row = html.match(/<li[^>]*>([\s\S]*?)<\/li>/)?.[1] ?? ""
  return row.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
}

describe("the transition level names (banco J2.2)", () => {
  it("are his eight columns, in his order", () => {
    const names = jordiColumnNames()

    expect(names).toHaveLength(HARMONIC_LEVELS.length)
    expect(names.map(normalise)).toEqual([
      "perfect match",
      normalise(T.levelBoost1.en),
      normalise(T.levelBoost2.en),
      normalise(T.levelBoost3.en),
      normalise(T.levelDrop1.en),
      normalise(T.levelDrop2.en),
      normalise(T.levelDrop3.en),
      normalise(T.levelMood.en),
    ])
  })

  it("keep the notation in Spanish and translate only the mood change", () => {
    for (const key of [
      "levelBoost1",
      "levelBoost2",
      "levelBoost3",
      "levelDrop1",
      "levelDrop2",
      "levelDrop3",
    ] as const) {
      expect(T[key].es, key).toBe(T[key].en)
    }
    expect(T.levelMood.es).toBe("Cambio de mood")
  })

  const LABEL: Record<Exclude<HarmonicLevel, "perfect">, keyof typeof T> = {
    boost_1: "levelBoost1",
    boost_2: "levelBoost2",
    boost_3: "levelBoost3",
    drop_1: "levelDrop1",
    drop_2: "levelDrop2",
    drop_3: "levelDrop3",
    mood: "levelMood",
  }

  for (const locale of ["en", "es"] as const) {
    it(`name every move of the 8A row by its column (${locale})`, () => {
      for (const level of HARMONIC_LEVELS) {
        if (level === "perfect") continue
        const label = (T[LABEL[level]] as Record<SiteLocale, string>)[locale]

        for (const { code, secondary } of targets(level)) {
          const reason = reasonFor(code, locale)
          const expected = secondary ? `${label} (${T.levelSecondary[locale]})` : label

          expect(reason, `8A → ${code}`).toContain(expected)
          if (!secondary) {
            expect(reason, `8A → ${code} is not a second choice`).not.toContain(
              T.levelSecondary[locale]
            )
          }
        }
      }
    })
  }

  it("says what the bench row expected for 8A→5A, 8A→11B and 8A→3A", () => {
    expect(reasonFor("5A", "es")).toContain("Energy Boost ++")
    expect(reasonFor("5A", "es")).not.toContain("Energy Boost +++")
    expect(reasonFor("11B", "es")).toContain("Cambio de mood")
    expect(reasonFor("3A", "es")).toContain("Energy Boost +++ (segunda opción)")
  })
})
