/**
 * The social kit (docs/social/kit-social-6-semanas.md) quotes the engine. This
 * holds it to the engine: the committed JSON and SVGs must be what
 * scripts/social-curves.mjs would write today, every row of the doc's number
 * table must match a fresh run, every engine sentence it quotes must still be
 * one the engine produces, and every product claim's capability and price must
 * still be what the registry says.
 *
 * When this goes red after an engine or example-set change: run
 * `node scripts/social-curves.mjs`, then reread the weeks' prose — the test
 * covers the tables and the quotes, not the sentences written around them.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import { describe, expect, it } from "vitest"

import { CAPABILITIES } from "@/lib/product/capabilities"
import { EXAMPLE_SET_TRACKS } from "@/lib/product/example-set"
import { PLAN_PRICING, type Plan } from "@/lib/product/plans"
import {
  BRAND,
  SOCIAL_IMAGES,
  SOCIAL_LOCALES,
  SVG_HEIGHT,
  SVG_WIDTH,
  computeSocialFacts,
  factAt,
  renderSocialImages,
  serializeFacts,
} from "@/scripts/social-curves-core"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const SOCIAL_DIR = path.join(ROOT, "docs", "social")
const DOC = readFileSync(path.join(SOCIAL_DIR, "kit-social-6-semanas.md"), "utf8")

const facts = computeSocialFacts()

function block(name: string): string {
  const start = DOC.indexOf(`<!-- ${name}:inicio -->`)
  const end = DOC.indexOf(`<!-- ${name}:fin -->`)
  expect(start, `marker ${name}:inicio`).toBeGreaterThan(-1)
  expect(end, `marker ${name}:fin`).toBeGreaterThan(start)
  return DOC.slice(start, end)
}

/** Table rows whose cells are all present, header and separator skipped. */
function tableRows(text: string): string[][] {
  return text
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|\s*-/.test(line))
    .map((line) =>
      line
        .slice(1, -1)
        .split("|")
        .map((cell) => cell.trim())
    )
    .slice(1)
}

function unquote(cell: string): string {
  const match = cell.match(/^`(.*)`$/)
  expect(match, `cell ${cell} should be in backticks`).not.toBeNull()
  return (match as RegExpMatchArray)[1]
}

function allStrings(value: unknown, into: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") {
    into.add(value)
  } else if (Array.isArray(value)) {
    value.forEach((entry) => allStrings(entry, into))
  } else if (value && typeof value === "object") {
    Object.values(value).forEach((entry) => allStrings(entry, into))
  }
  return into
}

describe("the engine read of the example set", () => {
  it("is deterministic", () => {
    expect(serializeFacts(computeSocialFacts())).toBe(serializeFacts(facts))
  })

  it("covers every track of the example set, in order", () => {
    expect(facts.set.trackCount).toBe(EXAMPLE_SET_TRACKS.length)
    expect(facts.analysis.curve).toHaveLength(EXAMPLE_SET_TRACKS.length)
    expect(facts.set.tracks.map((track) => track.name)).toEqual(
      EXAMPLE_SET_TRACKS.map((track) => track.name)
    )
  })

  it("uses the heuristic reorder, never the AI one", () => {
    expect(facts.source.engines.join(" ")).toContain("suggestReorder (heuristic, not AI)")
    expect(facts.source.engines.join(" ")).not.toMatch(/smart|claude|anthropic/i)
  })

  it("reads paths, including array indexes and lengths", () => {
    expect(factAt(facts, "analysis.setScore")).toBe(facts.analysis.setScore)
    expect(factAt(facts, "analysis.issues.length")).toBe(facts.analysis.issues.length)
    expect(factAt(facts, "transitions.0.from")).toBe(1)
    expect(factAt(facts, "no.such.path")).toBeUndefined()
  })
})

describe("the committed files", () => {
  it("hold the engine output the script would write today", () => {
    const committed = readFileSync(path.join(SOCIAL_DIR, "example-set-engine-output.json"), "utf8")
    expect(committed, "run `node scripts/social-curves.mjs`").toBe(serializeFacts(facts))
  })

  it("hold every image, byte for byte, and nothing else", () => {
    const rendered = renderSocialImages(facts)

    for (const [name, svg] of Object.entries(rendered)) {
      const file = path.join(SOCIAL_DIR, "assets", name)
      expect(existsSync(file), `${name} missing: run the script`).toBe(true)
      expect(readFileSync(file, "utf8"), `${name} is stale: run the script`).toBe(svg)
    }

    for (const locale of SOCIAL_LOCALES) {
      const onDisk = readdirSync(path.join(SOCIAL_DIR, "assets", locale)).sort()
      expect(onDisk).toEqual(Object.keys(SOCIAL_IMAGES).sort())
    }
  })

  it("draw in the brand kit's colours, at Instagram's portrait size", () => {
    for (const svg of Object.values(renderSocialImages(facts))) {
      expect(svg).toContain(`width="${SVG_WIDTH}" height="${SVG_HEIGHT}"`)
      expect(svg).toContain(`fill="${BRAND.bg}"`)
      // Every colour used is a brand token or a translucent white border.
      const colours = new Set(svg.match(/#[0-9A-Fa-f]{6}\b/g) ?? [])
      const brand = new Set(Object.values(BRAND).filter((value) => value.startsWith("#")))
      for (const colour of colours) {
        expect(brand, `${colour} is not a brand token`).toContain(colour)
      }
    }
  })
})

describe("the kit document", () => {
  it("quotes every engine figure as the engine computes it", () => {
    const rows = tableRows(block("cifras-del-motor"))
    expect(rows.length).toBeGreaterThan(20)

    for (const [label, pathCell, valueCell] of rows) {
      const factPath = unquote(pathCell)
      const expected = JSON.parse(unquote(valueCell))
      expect(factAt(facts, factPath), `${label} (${factPath})`).toEqual(expected)
    }
  })

  it("quotes only sentences the engine actually writes", () => {
    const quotes = block("motor-textual")
      .split("\n")
      .filter((line) => line.startsWith("> "))
      .map((line) => line.slice(2))
    const engineText = allStrings(facts)

    expect(quotes.length).toBeGreaterThan(0)
    for (const quote of quotes) {
      expect(engineText, quote).toContain(quote)
    }
  })

  it("names capabilities at the plan and status the registry gives them", () => {
    const rows = tableRows(block("capacidades"))
    expect(rows.length).toBeGreaterThan(0)

    for (const [keyCell, plan, status] of rows) {
      const key = unquote(keyCell) as keyof typeof CAPABILITIES
      expect(CAPABILITIES[key], key).toBeDefined()
      expect(CAPABILITIES[key].minPlan, key).toBe(plan)
      expect(CAPABILITIES[key].status, key).toBe(status)
    }
  })

  it("quotes the prices PLAN_PRICING holds", () => {
    const rows = tableRows(block("precios"))
    expect(rows).toHaveLength(3)

    for (const [planCell, monthly, yearly] of rows) {
      const plan = unquote(planCell) as Plan
      expect(PLAN_PRICING[plan].monthly, plan).toBe(Number(unquote(monthly)))
      expect(PLAN_PRICING[plan].yearly, plan).toBe(Number(unquote(yearly)))
    }
  })

  it("links only to clean energycurve.app pages that exist", () => {
    const links = DOC.match(/(?:https:\/\/)?energycurve\.app[^\s)`|,]*/g) ?? []
    expect(links.length).toBeGreaterThan(0)

    for (const raw of links) {
      const link = raw.replace(/[.:]$/, "")
      expect(link, "no UTM in the kit").not.toMatch(/utm_|\?/)

      const pagePath = link.replace(/^(https:\/\/)?energycurve\.app/, "")
      if (pagePath === "" || pagePath === "/") {
        continue
      }
      const group = pagePath.startsWith("/es") ? "(es)" : "(en)"
      expect(
        existsSync(path.join(ROOT, "app", group, pagePath, "page.tsx")),
        `${link} has no page`
      ).toBe(true)
    }
  })

  it("says the example set is real only while the code says so", () => {
    expect(facts.set.isPlaceholder).toBe(false)
    expect(DOC).toContain("**El set es real, no ficticio.**")
  })
})
