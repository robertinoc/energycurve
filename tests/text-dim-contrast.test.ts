import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * `--ec-text-dim` carries captions, labels and table text across the signed-in
 * app and backstage, so it is normal-size text and needs WCAG AA 4.5:1 on every
 * surface it sits on. Until 18 Dec 2026 it was `#6e6788`: 3.81:1 on the page
 * background and 3.26:1 on a raised card (quality report, F4-02). This reads the
 * tokens out of `app/globals.css` so a later edit cannot quietly undo it.
 */

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8")

function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!match) throw new Error(`token --${name} not found in globals.css`)
  return match[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe("--ec-text-dim contrast", () => {
  const dim = token("ec-text-dim")

  it.each(["ec-bg", "ec-sunken", "ec-surface", "ec-raised"])(
    "reaches AA 4.5:1 on --%s",
    (surface) => {
      expect(contrast(dim, token(surface))).toBeGreaterThanOrEqual(4.5)
    }
  )

  it("stays dimmer than --ec-text-muted, so the three text steps still read as three", () => {
    expect(luminance(dim)).toBeLessThan(luminance(token("ec-text-muted")))
  })
})
