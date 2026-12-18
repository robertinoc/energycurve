import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { SmartOrderWait } from "@/components/analysis/smart-order-wait"
import { ANALYSIS_UI } from "@/lib/content/analysis-copy"
import { decodeSmartOrderEvents, isSmartOrderStage } from "@/lib/smart-order/stream"
import {
  curveGeometry,
  formatElapsed,
  formatLimit,
  LONG_WAIT_MS,
  waitStage,
} from "@/lib/smart-order/wait"

/**
 * The wait used to be one line of text until the first track id landed — and
 * the ids land in the last second of a wait that, with real sets, ran from 7 s
 * to 115 s. These tests fail if any part of the wait goes back to having
 * nothing that moves or says where it is, if the screen invents a fraction it
 * doesn't have, or if reduced motion loses the animation's fallback.
 */

const NOW = 1_800_000_000_000
const CURVE = [3, 4, 5, 7, 9, 8, 6, 9, 7, 5]

function render(props: Partial<Parameters<typeof SmartOrderWait>[0]>) {
  return renderToStaticMarkup(
    createElement(SmartOrderWait, {
      locale: "es",
      contextName: "main time",
      targetCurve: CURVE,
      stage: null,
      placed: 0,
      total: 43,
      startedAt: NOW - 5_000,
      deadlineMs: 45_000,
      onCancel: () => {},
      ...props,
    })
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
})

afterEach(() => {
  vi.useRealTimers()
})

describe("which stage the wait is in", () => {
  it("follows what the stream reported, never the clock", () => {
    expect(waitStage({ stage: null, placed: 0, total: 43 })).toBe("sending")
    expect(waitStage({ stage: "thinking", placed: 0, total: 43 })).toBe("thinking")
    expect(waitStage({ stage: "writing", placed: 0, total: 43 })).toBe("writing")
    expect(waitStage({ stage: "writing", placed: 12, total: 43 })).toBe("placing")
    expect(waitStage({ stage: "writing", placed: 43, total: 43 })).toBe("finishing")
  })
})

describe("the words around the wait", () => {
  it("formats the elapsed time and the deadline from the server's number", () => {
    expect(formatElapsed(7_400)).toBe("0:07")
    expect(formatElapsed(114_524)).toBe("1:54")
    expect(formatLimit(120_000, "es")).toBe("2 minutos")
    expect(formatLimit(120_000, "en")).toBe("2 minutes")
    // The deadline since 17/12/2026.
    expect(formatLimit(45_000, "es")).toBe("45 segundos")
    expect(formatLimit(45_000, "en")).toBe("45 seconds")
    expect(formatLimit(90_000, "es")).toBe("90 segundos")
    expect(formatLimit(90_000, "en")).toBe("90 seconds")
    expect(formatLimit(60_000, "es")).toBe("1 minuto")
    expect(formatLimit(60_000, "en")).toBe("1 minute")
  })

  it("has every line in both languages, in the house Spanish", () => {
    const keys = [
      "smartWaitLabel",
      "smartWaitSending",
      "smartWaitThinking",
      "smartWaitWriting",
      "smartWaitFinishing",
      "smartWaitExpectation",
      "smartWaitLong",
      "smartWaitElapsed",
      "smartWaitCancel",
      "smartOrderCancelled",
    ] as const

    for (const key of keys) {
      expect(ANALYSIS_UI[key].en.length, key).toBeGreaterThan(0)
      expect(ANALYSIS_UI[key].es.length, key).toBeGreaterThan(0)
      // "temas" and "tonalidad", never the generic words.
      expect(ANALYSIS_UI[key].es, key).not.toMatch(/\b(canciones|pistas|tracks|clave)\b/i)
    }
  })
})

describe("the curve it draws", () => {
  it("is the set's ideal curve, with its peak marked", () => {
    const geometry = curveGeometry(CURVE, 320, 64)!

    expect(geometry.d.startsWith("M 0 ")).toBe(true)
    // The peak is the first 9, at index 4 of 10.
    expect(geometry.peak.x).toBeCloseTo((4 / 9) * 320, 0)
    expect(curveGeometry([5], 320, 64)).toBeNull()
  })

  it("draws a flat curve as a flat line instead of dividing by zero", () => {
    const geometry = curveGeometry([6, 6, 6], 320, 64)!

    expect(geometry.d).not.toContain("NaN")
    expect(geometry.peak.x).toBe(0)
    expect(geometry.peak.y).toBeCloseTo(52.5, 1)
  })
})

describe("the waiting screen", () => {
  it("moves and speaks from the first second, without inventing a fraction", () => {
    const markup = render({ stage: null })

    expect(markup).toContain('role="progressbar"')
    expect(markup).toContain("ec-wait-scan")
    expect(markup).toContain(ANALYSIS_UI.smartWaitSending.es)
    expect(markup).toContain("0:05")
    expect(markup).not.toContain("aria-valuenow")
    expect(markup).toContain("Suele tardar unos 10 segundos; como máximo, 45 segundos.")
  })

  it("names the reasoning stage while the model thinks", () => {
    const markup = render({ stage: "thinking" })

    expect(markup).toContain("La IA está probando transiciones contra la curva de main time")
    expect(markup).not.toContain("aria-valuenow")
  })

  it("switches to the real fraction once tracks land, with its own drawing", () => {
    const markup = render({ stage: "writing", placed: 12 })

    expect(markup).toContain('aria-valuenow="12"')
    expect(markup).toContain('aria-valuemax="43"')
    expect(markup).toContain("Ubicando temas: 12 de 43")
    expect(markup).toContain("ec-wait-fill")
    expect(markup).not.toContain("ec-wait-scan")
  })

  it("expects about ten seconds, and doesn't call 15 s long", () => {
    // Thinking off since 02/12: the measured runs took 7.9 s and 10.5 s.
    expect(LONG_WAIT_MS).toBe(20_000)
    const markup = render({ stage: "writing", startedAt: NOW - 15_000 })

    expect(markup).toContain("Suele tardar unos 10 segundos")
    expect(markup).not.toContain("Está tardando más de lo normal")
  })

  it("reassures once the wait runs long, and says what happens at the deadline", () => {
    const markup = render({ stage: "writing", startedAt: NOW - LONG_WAIT_MS - 1_000 })

    expect(markup).toContain("Está tardando más de lo normal")
    expect(markup).toContain("Si a los 45 segundos no terminó")
  })

  it("offers a way out at every stage", () => {
    for (const stage of [null, "thinking", "writing"] as const) {
      expect(render({ stage })).toContain(ANALYSIS_UI.smartWaitCancel.es)
    }
    expect(render({ placed: 20 })).toContain(ANALYSIS_UI.smartWaitCancel.es)
  })
})

describe("reduced motion", () => {
  it("stops the pulse but keeps the curve visible", () => {
    const css = readFileSync("app/globals.css", "utf8")
    const reduced = css.slice(css.indexOf(".ec-wait-scan {"))
    const block = reduced.slice(reduced.indexOf("@media (prefers-reduced-motion: reduce)"))

    expect(block).toMatch(/\.ec-wait-scan\s*{[^}]*animation:\s*none/)
    expect(block).toMatch(/\.ec-wait-scan\s*{[^}]*opacity:\s*0\.45/)
    expect(block).toMatch(/\.ec-wait-fill\s*{[^}]*transition:\s*none/)
  })
})

describe("the stage events on the wire", () => {
  it("accepts only the stages the server sends", () => {
    expect(isSmartOrderStage("thinking")).toBe(true)
    expect(isSmartOrderStage("writing")).toBe(true)
    expect(isSmartOrderStage("placing")).toBe(false)
    expect(isSmartOrderStage(null)).toBe(false)
  })

  it("decodes a stage between blank lines", () => {
    expect(decodeSmartOrderEvents('\n{"type":"stage","stage":"thinking"}\n\n').events).toEqual([
      { type: "stage", stage: "thinking" },
    ])
  })
})
