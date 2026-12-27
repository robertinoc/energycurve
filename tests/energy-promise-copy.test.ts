import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

import { ENERGY_MODEL_V3 } from "@/lib/engine/energy-model-v3"

/**
 * While `ENERGY_MODEL_V3` is null, nothing measured from audio changes a
 * track's energy. No text may say or imply that it does.
 */

const PROMISES = [
  // «measures the energy curve» and Mixed In Key measuring a track are true.
  /\b(we (also )?measure|measuring|measured) (the |your |its )?energy(?! curve)/i,
  /\benergy\b[^.|\n]{0,40}\b(measured|estimated|read) from (the |your )?(audio|file)/i,
  /\benergy\b[^.\n]{0,60}(from|and) (other )?(properties of the )?audio( properties)?/i,
  /audio measures it/i,
  /from BPM \+ from the audio/i,
  /\b(medimos|medir|medido|medida|midiendo) (la )?energ[ií]a/i,
  /energ[ií]a[^.|\n]{0,40}\b(medida|medido|estimada|leída) (del|desde el) (audio|archivo)/i,
  /energ[ií]a[^.\n]{0,60}propiedades del audio/i,
  /audio la mide/i,
  /del BPM \+ del audio/i,
]

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)

    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx|md)$/.test(path) ? [path] : []
  })
}

/** Everything a person reads: copy tables, mails, guides, blog and components. */
const SOURCES = ["lib/content", "lib/email", "content/blog", "components", "app"].flatMap(files)

const promises = (text: string) =>
  // Lines are joined so a sentence wrapped in Markdown is still one sentence.
  PROMISES.filter((pattern) => pattern.test(text.replace(/(?<!\n)\n(?!\n|\s*[|*/])/g, " ")))

describe.skipIf(ENERGY_MODEL_V3 !== null)("no text promises measured energy", () => {
  it("catches the sentences that did", () => {
    for (const old of [
      "and we measure the energy of each file",
      "Analysing the audio measures it",
      "y medimos la energía de cada archivo",
      "Analizar el audio la mide",
      "| from BPM + from the audio |",
      "| del BPM + del audio |",
      "Energy can be estimated from BPM and other audio properties",
      "la energía se puede estimar del BPM y de propiedades del audio",
    ]) {
      expect(promises(old), old).not.toEqual([])
    }
  })

  it.each(SOURCES)("%s", (path) => {
    expect(promises(readFileSync(path, "utf8"))).toEqual([])
  })
})
