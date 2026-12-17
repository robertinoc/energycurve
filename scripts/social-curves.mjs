#!/usr/bin/env node
/**
 * Writes the social kit's curves and numbers from the real engine.
 *
 *   node scripts/social-curves.mjs          # (re)write docs/social/
 *   node scripts/social-curves.mjs --check  # exit 1 if docs/social/ is stale
 *
 * Reads the example set (lib/product/example-set.ts), runs it through the
 * engines — energy, analysis, recommendations, the heuristic reorder (never the
 * AI ordering), harmony and per-mix rating — and writes:
 *
 *   docs/social/example-set-engine-output.json   every number the kit quotes
 *   docs/social/assets/{es,en}/*.svg             the images, brand-kit colours
 *
 * No network, no database, no credentials, no Claude call. The logic is in
 * scripts/social-curves-core.ts so the test suite can regenerate everything in
 * memory (tests/social-curves.test.ts) and fail when the committed copies drift
 * from what the engine says.
 *
 * SVG only, on purpose: the one rasteriser already installed (sharp, through
 * Next) bundles libvips, which is LGPL — and this repo takes no copyleft code.
 * Export to PNG by opening the SVG in a browser or in Figma.
 */

import "./register-ts.mjs"

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = fileURLToPath(new URL("..", import.meta.url))
const OUT_DIR = path.join(ROOT, "docs", "social")
const FACTS_FILE = path.join(OUT_DIR, "example-set-engine-output.json")
const ASSETS_DIR = path.join(OUT_DIR, "assets")

function gitCommit() {
  try {
    const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim()
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "lib"], { cwd: ROOT, encoding: "utf8" }).trim()
    return dirty ? `${sha} (lib/ con cambios sin commitear)` : sha
  } catch {
    return "desconocido"
  }
}

async function main() {
  const check = process.argv.includes("--check")
  const core = await import("./social-curves-core.ts")
  const facts = core.computeSocialFacts()
  const files = {
    [FACTS_FILE]: core.serializeFacts(facts),
    ...Object.fromEntries(
      Object.entries(core.renderSocialImages(facts)).map(([name, svg]) => [path.join(ASSETS_DIR, name), svg])
    ),
  }

  const stale = Object.entries(files).filter(
    ([file, content]) => !existsSync(file) || readFileSync(file, "utf8") !== content
  )

  if (check) {
    for (const [file] of stale) {
      console.error(`desactualizado: ${path.relative(ROOT, file)}`)
    }
    process.exit(stale.length === 0 ? 0 : 1)
  }

  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, content)
  }

  console.log(`${Object.keys(files).length} archivos en docs/social/ (${stale.length} cambiaron)`)
  console.log(`motor en el commit ${gitCommit()}`)
  console.log(
    `puntaje ${facts.analysis.setScore} · ${facts.analysis.issues.length} problemas · reorden ${facts.reorder ? facts.reorder.setScore : "ninguno"}`
  )
}

await main()
