import { existsSync, readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"


/**
 * The three recurring red runs of November and December 2026, pinned so they
 * cannot come back quietly. docs/ci.md has the history and the numbers; each
 * block here says which part of it it holds in place.
 */

const ROOT = process.cwd()

/**
 * Same rule as `stripComments` in workflow-integrity.test.ts (everything after
 * a `#` goes), repeated rather than imported: importing a test file registers
 * its suites a second time in this one.
 */
const stripComments = (text: string) =>
  text
    .split("\n")
    .map((line) => (line.includes("#") ? line.slice(0, line.indexOf("#")) : line))
    .join("\n")
const read = (path: string) => readFileSync(join(ROOT, path), "utf8")

function sourceFiles(dir: string): string[] {
  return readdirSync(join(ROOT, dir)).flatMap((name) => {
    const rel = join(dir, name)
    if (name === "node_modules" || name.startsWith(".")) return []
    if (statSync(join(ROOT, rel)).isDirectory()) return sourceFiles(rel)
    return /\.(ts|tsx|mts|mjs|js)$/.test(name) ? [rel] : []
  })
}

describe("the build reaches no font CDN (docs/ci.md §1)", () => {
  it("nothing imports next/font/google", () => {
    const offenders = ["app", "components", "lib"]
      .flatMap(sourceFiles)
      .filter((file) => /from\s+["']next\/font\/google["']/.test(read(file)))

    // A reintroduced import puts fonts.googleapis.com back inside every build,
    // and a Google hiccup back in front of every merge.
    expect(offenders).toEqual([])
  })

  it("every font file the loaders name is in the repo, with its licence", () => {
    const fontsTs = read("components/layout/fonts.ts")
    const subsetsCss = read("components/layout/fonts/subsets.css")

    const named = [
      ...[...fontsTs.matchAll(/path: "\.\/fonts\/([^"]+\.woff2)"/g)].map((m) => m[1]),
      ...[...subsetsCss.matchAll(/url\("\.\/([^"]+\.woff2)"\)/g)].map((m) => m[1]),
    ]

    expect(new Set(named).size).toBe(15)
    for (const file of named) {
      expect(existsSync(join(ROOT, "components/layout/fonts", file)), file).toBe(true)
    }
    for (const licence of ["OFL-Manrope.txt", "OFL-SpaceGrotesk.txt", "OFL-SpaceMono.txt"]) {
      expect(read(`components/layout/fonts/${licence}`)).toContain("SIL OPEN FONT LICENSE Version 1.1")
    }
  })

  it("keeps the same display and the three variables globals.css reads", () => {
    const fontsTs = read("components/layout/fonts.ts")

    expect(fontsTs.match(/display: "swap"/g)).toHaveLength(3)
    expect(read("components/layout/fonts/subsets.css")).not.toMatch(/font-display:\s*(?!swap)\S/)
    for (const variable of ["--font-manrope", "--font-space-grotesk", "--font-space-mono"]) {
      expect(fontsTs).toContain(`"${variable}"`)
      expect(read("app/globals.css")).toContain(`var(${variable})`)
    }
  })

  it("builds once, without the retry loop the CDN needed", () => {
    const ci = stripComments(read(".github/workflows/ci.yml"))

    expect(ci.match(/- name: Production build\n\s+run: npm run build\n/g)).toHaveLength(2)
    expect(ci).not.toMatch(/build attempt/)
  })
})

describe("browser system dependencies (docs/ci.md §2)", () => {
  const ci = stripComments(read(".github/workflows/ci.yml"))
  const script = read("scripts/ci/install-browser-deps.sh")

  it("each shard names the one browser it installs", () => {
    const shards = [...ci.matchAll(/- shard: (\S+)\n\s+browser: (\S+)\n/g)].map((m) => [m[1], m[2]])

    expect(Object.fromEntries(shards)).toEqual({
      chromium: "chromium",
      firefox: "firefox",
      webkit: "webkit",
      "mobile-safari": "webkit",
      auth: "chromium",
    })
  })

  it("the binary cache key and the install command read the same browser", () => {
    expect(ci).toMatch(/key: playwright-\$\{\{ runner\.os \}\}-\$\{\{ matrix\.browser \}\}-/)
    expect(ci).toMatch(/BROWSER: \$\{\{ matrix\.browser \}\}\n\s+run: npx playwright install "\$BROWSER"/)
  })

  it("installs system packages through the script, and never kills apt", () => {
    expect(ci).toMatch(/run: scripts\/ci\/install-browser-deps\.sh "\$BROWSER"/)
    expect(ci).not.toMatch(/install-deps/)
    // `timeout` around apt is what orphaned the lock holder.
    expect(stripComments(script)).not.toMatch(/\btimeout\s+\d/)
    expect(script).toMatch(/DPkg::Lock::Timeout/)
    expect(script).toMatch(/--dry-run "\$browser"/)
  })

  it("caches the downloaded packages where the script puts them", () => {
    expect(ci).toMatch(/path: ~\/\.cache\/apt-archives/)
    expect(script).toContain('archives="${APT_ARCHIVES_DIR:-$HOME/.cache/apt-archives}"')
  })
})

describe("Core Web Vitals without its key (docs/ci.md §4)", () => {
  const cwv = stripComments(read(".github/workflows/cwv-log.yml"))

  it("skips with a notice instead of failing", () => {
    expect(cwv).toMatch(/::notice title=Core Web Vitals no medido::/)
    expect(cwv).toMatch(/salteado, no medido/)
    expect(cwv).toMatch(/if: steps\.key\.outputs\.present == 'true'/)
  })

  it("commits only a row that exists", () => {
    expect(cwv).toMatch(/if: needs\.measure\.outputs\.row != ''/)
  })
})
