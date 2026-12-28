import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { PLAYLIST_FILES } from "./fixtures/picked-files"

/**
 * The samples handed out for testing on a real phone are the ones the tests
 * read. To rebuild them: `WRITE_SAMPLES=1 npx vitest run tests/phone-samples`.
 */
const DIR = "docs/qa/muestras-telefono"
const HANDED_OUT = ["set.xml", "set.txt", "set.nml", "set.m3u8", "set.m3u", "set.csv", "set.nml 4"]

describe("the phone samples", () => {
  it.each(HANDED_OUT)("%s is what the tests read", (name) => {
    const { buffer } = PLAYLIST_FILES.find((file) => file.name === name)!

    if (process.env.WRITE_SAMPLES) {
      mkdirSync(DIR, { recursive: true })
      writeFileSync(`${DIR}/${name}`, buffer)
    }

    expect(readFileSync(`${DIR}/${name}`).equals(buffer)).toBe(true)
  })
})
