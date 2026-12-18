import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { IMPORT_MAX_TRACKS, tooManyTracksMessage } from "@/lib/playlists/import-limit"

/**
 * Banco SETS.4, the half that happens in the browser: a pasted list of more
 * than 80 tracks says so BEFORE it is sent, and the button stays off — the
 * same thing the file import does (tests/split-import.test.ts, «says too many
 * before anything is sent», and the button there is `disabled={!ready}`).
 *
 * The manual panel lives on the dashboard, so a public e2e can't reach it and
 * this renders the component itself with the list already pasted
 * (`initialText`, the prop the free tool uses to hand a set over). The server
 * half — 81 lines rejected whole, nothing written — is
 * tests/import-limit.test.ts, «the pasted tracklist».
 *
 * Only the server action is replaced: importing it would pull in the session
 * and the database, and rendering never calls it.
 */
vi.mock("@/app/(en)/dashboard/playlists/actions", () => ({
  createPlaylistWithTracksAction: vi.fn(),
}))

const { ManualCreatePanel } = await import("@/components/playlists/manual-create-panel")

const lines = (count: number) =>
  Array.from({ length: count }, (_, i) => `Artist ${i + 1} - Track ${i + 1}`).join("\n")

function render(count: number, locale: "en" | "es") {
  return renderToStaticMarkup(
    createElement(ManualCreatePanel, {
      locale,
      customContexts: [],
      customGenres: [],
      initialText: lines(count),
    })
  )
}

/** The submit button's opening tag. */
function submitButton(html: string): string {
  const tag = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0]
  expect(tag, "the panel has a submit button").toBeDefined()
  return tag!
}

/** Text as a reader meets it, with React's markers and the escapes undone. */
function text(html: string): string {
  return html
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
}

describe("pasting more than 80 tracks by hand (banco SETS.4)", () => {
  it("is the optimizer's 80", () => {
    expect(IMPORT_MAX_TRACKS).toBe(80)
  })

  for (const locale of ["en", "es"] as const) {
    it(`warns before sending and holds the button at 81 (${locale})`, () => {
      const html = render(81, locale)

      expect(text(html)).toContain(tooManyTracksMessage(81, locale))
      expect(submitButton(html)).toMatch(/\sdisabled=""/)
    })

    it(`says how many came in for a long list, not a fixed number (${locale})`, () => {
      expect(text(render(140, locale))).toContain(tooManyTracksMessage(140, locale))
    })

    it(`lets exactly 80 through, with no warning (${locale})`, () => {
      const html = render(80, locale)

      expect(text(html)).not.toContain(tooManyTracksMessage(80, locale))
      expect(submitButton(html)).not.toMatch(/\sdisabled=""/)
      expect(text(html)).toContain(
        formatTemplate(DASHBOARD_COPY.manualCreate.createWithTracksCta[locale], { count: 80 })
      )
    })
  }

  it("names the count and where the limit comes from, in both languages", () => {
    expect(tooManyTracksMessage(81, "en")).toMatch(/81 tracks.*limit is 80.*order optimizer/)
    expect(tooManyTracksMessage(81, "es")).toMatch(/81 temas.*límite es 80.*optimizador de orden/)
  })
})
