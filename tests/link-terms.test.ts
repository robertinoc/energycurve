import { describe, expect, it } from "vitest"

import { linkGlossaryTerms, termsLinkedByHand } from "@/lib/blog/link-terms"
import { listPosts } from "@/lib/blog/posts"
import { parseMarkdown, type BlogBlock, type InlineNode } from "@/lib/blog/markdown"

/**
 * The articles are not edited by this branch. That is the property under test:
 * the linking happens on parsed nodes, so the `.md` files keep their prose and
 * their history, and what changes is only what the reader sees.
 */

function inlineNodes(blocks: BlogBlock[]): InlineNode[] {
  return blocks.flatMap((block) => {
    if (block.kind === "paragraph") return block.inline
    if (block.kind === "heading") return block.inline
    if (block.kind === "list") return block.items.flat()
    if (block.kind === "table") return [...block.header.flat(), ...block.rows.flat(2)]
    return []
  })
}

function termNodes(blocks: BlogBlock[]) {
  return inlineNodes(blocks).filter((node) => node.kind === "term")
}

function textOf(blocks: BlogBlock[]): string {
  return inlineNodes(blocks)
    .map((node) => ("text" in node ? node.text : ""))
    .join("")
}

/** Every href in an article that lands on a glossary entry, manual or automatic. */
function glossaryHrefs(blocks: BlogBlock[]): string[] {
  const nodes = blocks.flatMap((block) =>
    block.kind === "faq"
      ? block.entries.flatMap((entry) => entry.answer)
      : inlineNodes([block])
  )

  return nodes
    .filter((node) => node.kind === "link" || node.kind === "term")
    .map((node) => ("href" in node ? node.href : ""))
    .filter((href) => /\/(glossary|glosario)\//.test(href))
}

describe("a term the article already links by hand (H-18)", () => {
  it("is not linked a second time on an earlier mention", () => {
    // The shape of the bug: the first mention is plain, a later one is a
    // hand-written link. Before H-18 the first mention got a term link too.
    const blocks = parseMarkdown(
      "Every track has a tempo in BPM.\n\nMeasured in [BPM](/glossary/bpm), as ever."
    )

    const linked = linkGlossaryTerms(blocks, "en")

    expect(termNodes(linked).filter((node) => node.id === "bpm")).toHaveLength(0)
    expect(glossaryHrefs(linked)).toEqual(["/glossary/bpm"])
  })

  it("recognises the link in either language, with a trailing slash or a fragment", () => {
    const blocks = parseMarkdown(
      "[uno](/es/glosario/bpm/) y [dos](https://energycurve.app/glossary/bpm#tempo)."
    )

    expect([...termsLinkedByHand(blocks)]).toEqual(["bpm"])
  })

  it("leaves a link to anything that is not a glossary entry alone", () => {
    const blocks = parseMarkdown("See the [pricing](/pricing) page. BPM matters.")

    expect(termsLinkedByHand(blocks).size).toBe(0)
    expect(termNodes(linkGlossaryTerms(blocks, "en")).map((node) => node.id)).toContain(
      "bpm"
    )
  })

  it("holds for every published article: no glossary entry is linked twice", () => {
    // The e2e check counts `.ec-term` only — the automatic links — which is why
    // H-18 passed it: the duplicates were one automatic and one hand-written.
    // This counts both, on every article, so a new `.md` cannot bring it back.
    const twice = listPosts("en")
      .concat(listPosts("es"))
      .flatMap((post) => {
        const hrefs = glossaryHrefs(linkGlossaryTerms(post.blocks, post.locale))
        const repeated = [...new Set(hrefs.filter((href, i) => hrefs.indexOf(href) !== i))]
        return repeated.map((href) => `${post.locale}/${post.slug} → ${href}`)
      })

    expect(twice).toEqual([])
  })
})

describe("linking glossary terms into an article", () => {
  it("links a term the first time it appears and not afterwards", () => {
    const blocks = parseMarkdown(
      "El BPM de un tema importa.\n\nY el BPM otra vez, y el BPM una tercera."
    )

    const linked = linkGlossaryTerms(blocks, "es")
    const terms = termNodes(linked).filter((node) => node.id === "bpm")

    expect(terms).toHaveLength(1)
    expect(terms[0].text).toBe("BPM")
    expect(terms[0].href).toBe("/es/glosario/bpm")
  })

  it("leaves the text itself untouched", () => {
    const source = "La tonalidad de un tema y su BPM."
    const linked = linkGlossaryTerms(parseMarkdown(source), "es")

    expect(textOf(linked)).toBe(source)
  })

  it("keeps the capitalisation the article used", () => {
    const linked = linkGlossaryTerms(
      parseMarkdown("Tonalidad al principio de la frase."),
      "es"
    )

    expect(termNodes(linked)[0].text).toBe("Tonalidad")
  })

  it("matches whole words only", () => {
    // "dropped" contains "drop"; "keyboard" contains "key".
    const linked = linkGlossaryTerms(
      parseMarkdown("The track dropped and the keyboard buzzed."),
      "en"
    )

    expect(termNodes(linked)).toHaveLength(0)
  })

  it("prefers the longer phrase when two overlap", () => {
    const linked = linkGlossaryTerms(
      parseMarkdown("La rueda Camelot ordena las tonalidades."),
      "es"
    )

    const camelot = termNodes(linked).find((node) => node.id === "rueda-camelot")
    expect(camelot?.text).toBe("rueda Camelot")
  })

  it("never links inside a heading", () => {
    const linked = linkGlossaryTerms(parseMarkdown("## El BPM y nada más"), "es")

    expect(termNodes(linked)).toHaveLength(0)
  })

  it("never links inside an existing link, or inside bold or italic", () => {
    const linked = linkGlossaryTerms(
      parseMarkdown("Mirá [el BPM](/es/glosario) y el **BPM** y el *BPM*."),
      "es"
    )

    expect(termNodes(linked)).toHaveLength(0)
  })

  it("carries the short definition, so the tooltip needs no second lookup", () => {
    const linked = linkGlossaryTerms(parseMarkdown("Hablemos de BPM."), "es")

    expect(termNodes(linked)[0].short.length).toBeGreaterThan(0)
  })

  describe("over the real articles", () => {
    const posts = listPosts("es")

    it("has articles to work on", () => {
      expect(posts.length).toBeGreaterThan(0)
    })

    it.each(posts.map((post) => [post.slug, post] as const))(
      "%s gains links without changing a character of its prose",
      (_slug, post) => {
        const linked = linkGlossaryTerms(post.blocks, post.locale)

        expect(textOf(linked)).toBe(textOf(post.blocks))
        expect(linked).toHaveLength(post.blocks.length)
      }
    )

    it("links at most one node per term across an article", () => {
      for (const post of posts) {
        const ids = termNodes(linkGlossaryTerms(post.blocks, post.locale)).map(
          (node) => node.id
        )

        expect(new Set(ids).size).toBe(ids.length)
      }
    })

    it("links something in the articles that use the vocabulary", () => {
      const linkedSomewhere = posts.flatMap((post) =>
        termNodes(linkGlossaryTerms(post.blocks, post.locale)).map(
          (node) => node.id
        )
      )

      // These are the words a grep says are actually in the articles. If one
      // stops being linked, either an article changed or the match phrases
      // drifted — both worth knowing about.
      //
      // `cue-point` joined on 30/09/2026, when the Traktor → Rekordbox article
      // gained a paragraph on what the playlist converter does not carry.
      //
      // `breakdown` and `drop` joined on 16/12/2026, with the phrasing article:
      // the first Spanish article that talks about the inside of a track.
      expect(new Set(linkedSomewhere)).toEqual(
        new Set([
          "curva-de-energia",
          "bpm",
          "tonalidad",
          "rueda-camelot",
          "mezcla-armonica",
          "warm-up",
          "peak-time",
          "pitch",
          "transicion",
          "cue-point",
          "breakdown",
          "drop",
        ])
      )
    })
  })
})
