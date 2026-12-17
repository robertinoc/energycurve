import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * `docs/security/remediation-register.md` is the closure record a data room
 * reads: eighteen findings, what changed, and which file or test proves it.
 *
 * It needs guarding in two directions, and the second one is the reason this
 * file exists at all.
 *
 * **Forwards:** every file it cites as evidence has to exist. A control renamed
 * in a refactor leaves the register asserting a fix that points at nothing, and
 * prose does not break on its own.
 *
 * **Backwards:** the register must not disagree with the documents it summarises.
 * Writing it turned up that `findings-2026-09.md` had been describing S-06 —
 * the in-memory rate limiter — as "NO CORREGIDO" for as long as the shared
 * Postgres version had existed. That drift is the quietest kind: a gap reported
 * as open when it is closed does no visible harm, so nobody goes looking. It
 * costs the reader exactly as much as the other direction, because one stale row
 * means none of the rows can be taken at face value.
 */

const REGISTER_PATH = "docs/security/remediation-register.md"
const REGISTER = readFileSync(join(process.cwd(), REGISTER_PATH), "utf8")

const FINDINGS = readFileSync(
  join(process.cwd(), "docs/security/findings-2026-09.md"),
  "utf8"
)

/**
 * Paths cited in backticks, picked by shape — a slash and a known extension —
 * so prose about `CRON_SECRET` or `feature_usage` is not mistaken for a file.
 *
 * Relative paths resolve against the register's own directory, which is how a
 * reader clicking the link resolves them.
 */
function citedPaths(): string[] {
  const matches = REGISTER.matchAll(
    /`([\w./@[\]-]+\/[\w./@[\]-]+\.(?:ts|tsx|yml|yaml|json|md|sql|mjs))`/g
  )

  return [...new Set([...matches].map((match) => match[1]))]
}

function resolveCited(path: string): string {
  // Only `./` and `../` are doc-relative. A leading dot alone is not enough:
  // `.github/workflows/ci.yml` is a repo-root path, and resolving it against
  // `docs/security/` was this test's first false failure.
  const docRelative = path.startsWith("./") || path.startsWith("../")

  return docRelative
    ? resolve(join(process.cwd(), dirname(REGISTER_PATH)), path)
    : join(process.cwd(), path)
}

describe("the evidence exists", () => {
  const paths = citedPaths()

  it("cites a meaningful number of files, so the check isn't vacuous", () => {
    expect(paths.length).toBeGreaterThan(15)
  })

  it.each(citedPaths())("%s", (path) => {
    expect(
      existsSync(resolveCited(path)),
      `${REGISTER_PATH} cites ${path}`
    ).toBe(true)
  })
})

/**
 * The ids in one of the register's tables: the text between its `### ` heading
 * and the next heading or rule. Split on the heading, not on a word inside it —
 * "### Reabiertos" contains "biertos", and the first version of this split
 * swallowed the reopened table into the closed one.
 */
function sectionIds(heading: string): string[] {
  const start = REGISTER.indexOf(`### ${heading}\n`)

  if (start === -1) return []

  const body = REGISTER.slice(start + heading.length + 5)
  const end = body.search(/^(### |---)/m)
  const section = end === -1 ? body : body.slice(0, end)

  return [...section.matchAll(/^\| \*\*(S-\d+)\*\* \|/gm)].map((match) => match[1])
}

const CLOSED = sectionIds("Corregidos")
const REOPENED = sectionIds("Reabiertos")
const OPEN_DECISION = sectionIds("Abiertos por decisión de producto o por infraestructura")
const OPEN_CONSOLE = sectionIds("Abiertos y dependen de una acción en un panel")

describe("the tables add up", () => {
  /**
   * Added 16/12/2026. The summary said "11 corregidos · 3 abiertos por
   * decisión · 4 de panel" for three months: 18 only if you counted G-3, which
   * is not one of the eighteen, and left out S-08, which was in the decision
   * table. Nobody adds up a summary line, so now something does.
   */
  const all = [...CLOSED, ...REOPENED, ...OPEN_DECISION, ...OPEN_CONSOLE]

  it("carries each of S-01 to S-18 exactly once", () => {
    const expected = Array.from({ length: 18 }, (_, index) =>
      `S-${String(index + 1).padStart(2, "0")}`
    )

    expect([...all].sort()).toEqual(expected)
  })

  it("says the same numbers in its summary as in its tables", () => {
    const summary = REGISTER.match(
      /\*\*18 hallazgos · (\d+) corregidos · (\d+) reabiertos? · (\d+) abiertos por decisión o\s+infraestructura · (\d+) que depende/
    )

    expect(summary, "the summary line in section 1").not.toBeNull()

    const [, closed, reopened, decision, console] = summary!.map(Number)

    expect({ closed, reopened, decision, console }).toEqual({
      closed: CLOSED.length,
      reopened: REOPENED.length,
      decision: OPEN_DECISION.length,
      console: OPEN_CONSOLE.length,
    })
  })
})

describe("it agrees with the findings report", () => {
  /** `### S-06 · …` followed by `**Severidad: media. CORREGIDO.**` */
  function statusLines(): Map<string, string> {
    const statuses = new Map<string, string>()

    for (const match of FINDINGS.matchAll(
      /^### (S-\d+) ·[^\n]*\n\*\*([^*]+)\*\*/gm
    )) {
      statuses.set(match[1], match[2])
    }

    return statuses
  }

  it("parses both documents, so the comparison isn't vacuous", () => {
    expect(statusLines().size).toBeGreaterThan(8)
    expect(CLOSED.length).toBeGreaterThan(8)
  })

  it.each(CLOSED)(
    "%s is not still reported as open in findings-2026-09.md",
    (id) => {
      const status = statusLines().get(id)

      // A finding the register carries but the findings report never numbered
      // is fine — S-11 is exactly that, and the register says so. What is not
      // fine is the same id being closed in one document and open in the other.
      if (status === undefined) return

      expect(
        status,
        `${REGISTER_PATH} closes ${id} while findings-2026-09.md still calls it open`
      ).not.toMatch(/NO CORREGIDO|REABIERTO/)
    }
  )

  it.each([...REOPENED, ...OPEN_DECISION])(
    "%s is not reported as closed in findings-2026-09.md",
    (id) => {
      const status = statusLines().get(id)

      if (status === undefined) return

      expect(
        status,
        `${REGISTER_PATH} keeps ${id} open while findings-2026-09.md calls it closed`
      ).toMatch(/NO CORREGIDO|PARCIAL|REABIERTO|Sin acción/i)
    }
  )
})

/** Source with comments removed: several of these keywords live in comments. */
function code(relative: string): string {
  return readFileSync(join(process.cwd(), relative), "utf8")
    // Not preceded by a slash: `https://*.vercel.com` in the CSP opens a
    // "comment" otherwise, and swallows the code after it.
    .replace(/(^|[^/])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1")
}

describe("the open items stay open", () => {
  /**
   * Read backwards until you see what it is for: these assertions FAIL when a
   * gap is actually closed. The failure is the reminder to move the row.
   *
   * **Rewritten 16/12/2026**, because the first version could not fail. It
   * asserted that the register contained the words `CRON_SECRET`, `0027` and
   * `0029` — which it would contain whether the row said open or closed — and
   * it stayed green for three months while both gaps had been closed in the
   * consoles. Same mistake `compliance-claims.test.ts` documents: measuring the
   * document instead of the thing the document describes.
   *
   * So where the state lives in the code, the code is read. Where it lives in a
   * console (MFA, the backup restore), no test in this repo can see it, and the
   * check below says so in its name instead of pretending.
   */
  it("S-04: the CSP is still Report-Only while the register says so", () => {
    const config = code("next.config.ts")

    expect(OPEN_DECISION).toContain("S-04")
    expect(config).toMatch(/key: "Content-Security-Policy-Report-Only"/)
    expect(config).not.toMatch(/key: "Content-Security-Policy"/)
  })

  it("S-05: no includeSubDomains is configured while the register says it is a pending decision", () => {
    expect(OPEN_DECISION).toContain("S-05")
    expect(code("next.config.ts")).not.toMatch(/includeSubDomains/)
    expect(code("vercel.json")).not.toMatch(/includeSubDomains/)
  })

  it("S-07: share links still have no per-link revocation", () => {
    expect(OPEN_DECISION).toContain("S-07")

    const token = code("lib/playlists/share-token.ts")
    const migrations = readdirSync(join(process.cwd(), "supabase/migrations"))
      .map((file) => readFileSync(join(process.cwd(), "supabase/migrations", file), "utf8"))
      .join("\n")

    expect(token).not.toMatch(/revok|expires/i)
    expect(migrations).not.toMatch(/share_(token|link)s?\b/i)
  })

  it("S-08: the hardcoded fallback admin is still in the code", () => {
    // When `BACKSTAGE_ADMIN_EMAILS` is confirmed in production and the fallback
    // goes, this fails — and S-08 moves, with S-17 if MFA is on by then.
    expect(OPEN_DECISION).toContain("S-08")
    expect(code("lib/backstage/config.ts")).toMatch(/FALLBACK_ADMIN_EMAILS = \[/)
  })

  it("S-17 and G-3 live in consoles — this only checks the words, and says so", () => {
    expect(OPEN_CONSOLE).toContain("S-17")
    expect(REGISTER).toMatch(/\*\*G-3\*\*/)
    expect(REGISTER).toMatch(/restauración\s+de\s+backup/i)
  })

  it("S-16 and S-18 stay closed only while the code still needs them", () => {
    // Closed by console actions. What the repo can still hold: the cron refuses
    // without its secret, and the migrations the register calls applied exist.
    expect(CLOSED).toEqual(expect.arrayContaining(["S-16", "S-18"]))
    expect(code("app/api/cron/retention/route.ts")).toMatch(/process\.env\.CRON_SECRET/)

    for (const migration of ["0027", "0028", "0029"]) {
      expect(
        readdirSync(join(process.cwd(), "supabase/migrations")).some((file) =>
          file.startsWith(`${migration}_`)
        )
      ).toBe(true)
    }
  })

  it("still says there was no pentest and no verification with real accounts", () => {
    // The single most important sentence in the document. If a summary of this
    // register ever loses it, the register starts reading like a pentest report.
    expect(REGISTER).toMatch(/no hubo pentest/i)
    expect(REGISTER).toMatch(/cuentas reales/i)
  })

  it("still says the audit was run by whoever wrote the code", () => {
    expect(REGISTER).toMatch(/quien escribió el código/i)
  })
})
