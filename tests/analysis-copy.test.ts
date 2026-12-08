import { describe, expect, it } from "vitest"

import {
  ANALYSIS_UI,
  CONTEXT_DISPLAY_NAMES,
  CONTEXT_LABELS,
  ISSUE_COPY,
  FIX_COPY,
  fixActionTemplate,
  SEVERITY_LABELS,
  SUBSCORE_LABELS,
} from "@/lib/content/analysis-copy"
import { supportedLocales } from "@/lib/content/site-copy"

function collectLeaves(
  node: unknown,
  path: string,
  leaves: Array<{ path: string; label: Record<string, string> }>
) {
  if (node && typeof node === "object") {
    const record = node as Record<string, unknown>
    const keys = Object.keys(record)
    const isLeaf =
      keys.length > 0 &&
      keys.every(
        (key) =>
          (supportedLocales as readonly string[]).includes(key) &&
          typeof record[key] === "string"
      )

    if (isLeaf) {
      leaves.push({ path, label: record as Record<string, string> })
      return
    }

    for (const key of keys) {
      collectLeaves(record[key], `${path}.${key}`, leaves)
    }
  }
}

function allLeaves() {
  const leaves: Array<{ path: string; label: Record<string, string> }> = []
  collectLeaves(ANALYSIS_UI, "ANALYSIS_UI", leaves)
  collectLeaves(CONTEXT_LABELS, "CONTEXT_LABELS", leaves)
  collectLeaves(CONTEXT_DISPLAY_NAMES, "CONTEXT_DISPLAY_NAMES", leaves)
  collectLeaves(SEVERITY_LABELS, "SEVERITY_LABELS", leaves)
  collectLeaves(SUBSCORE_LABELS, "SUBSCORE_LABELS", leaves)
  collectLeaves(ISSUE_COPY, "ISSUE_COPY", leaves)
  return leaves
}

describe("analysis-copy", () => {
  it("has a non-empty string for every locale on every label", () => {
    const leaves = allLeaves()
    expect(leaves.length).toBeGreaterThan(40)

    for (const { path, label } of leaves) {
      for (const locale of supportedLocales) {
        expect(label[locale], `${path} (${locale})`).toBeTruthy()
      }
    }
  })

  it("keeps template slots consistent across locales", () => {
    const slotsOf = (template: string) =>
      [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()

    for (const { path, label } of allLeaves()) {
      expect(slotsOf(label.es), `${path} slots`).toEqual(slotsOf(label.en))
    }
  })
})

describe("fixActionTemplate (singular wording)", () => {
  it("uses the singular form for one track and the plural otherwise (A6)", () => {
    const copy = FIX_COPY.context_range
    expect(copy.actionOne, "context_range needs a singular form").toBeDefined()

    // One track: no "{count}" slot, so no "these 1 tracks".
    expect(fixActionTemplate(copy, 1, "en")).not.toContain("{count}")
    expect(fixActionTemplate(copy, 1, "es")).not.toContain("{count}")
    expect(fixActionTemplate(copy, 1, "es")).toContain("este tema")

    // More than one: the plural template, with its {count} slot intact.
    expect(fixActionTemplate(copy, 3, "en")).toContain("{count}")
    expect(fixActionTemplate(copy, 3, "es")).toContain("{count}")
  })

  it("falls back to the plural action when there is no singular form", () => {
    const copy = FIX_COPY.abrupt_drop
    expect(copy.actionOne).toBeUndefined()
    expect(fixActionTemplate(copy, 1, "en")).toBe(copy.action.en)
  })
})
