import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { markerLabel } from "@/components/analysis/fix-map-curve"
import { FIX_COPY, formatTemplate, shownDelta } from "@/lib/content/analysis-copy"
import type { SetFix } from "@/lib/engine/fixes"

const fix = (issueType: string, delta: number) =>
  ({ issueType, delta, markerPosition: 4 }) as SetFix

describe("energy steps are shown with one decimal at most", () => {
  it("on the curve", () => {
    expect(markerLabel(fix("abrupt_spike", 3.999999999999999), "en")).toBe("SPIKE +4")
    expect(markerLabel(fix("abrupt_drop", -3.1999999999999997), "es")).toBe("CAÍDA -3.2")
  })

  it.each(["en", "es"] as const)("on the fix card (%s)", (locale) => {
    const why = formatTemplate(FIX_COPY.abrupt_spike.why[locale], {
      delta: shownDelta(3.999999999999999),
    })

    expect(why).toContain("+4 ")
    // The card builds its own sentence, so it has to go through the same rounding.
    expect(readFileSync("components/analysis/analysis-workbench.tsx", "utf8")).toContain(
      "delta: shownDelta("
    )
  })
})
