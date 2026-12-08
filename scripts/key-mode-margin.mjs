#!/usr/bin/env node
/**
 * Calibrates and measures the major margin (DEFAULT_KEY_VARIANT.majorMargin)
 * on rows saved by `scripts/key-accuracy.mjs --json OUT --chroma`.
 *
 *   node scripts/key-mode-margin.mjs filas-con-croma.json
 *
 * Chooses the margin on one half of the tracks and reports it on the other
 * (lib/audio/key-margin-calibration.ts says why, and how the halves are cut),
 * next to the trivial line "detected tonic, always minor" and Traktor's own
 * share of minor keys. No audio is read: the chroma in the rows is enough.
 */

import "./register-ts.mjs"

import { readFileSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const pct = (part, whole) => (whole === 0 ? "—" : `${Math.round((100 * part) / whole)} %`)
const p = (value) => (value < 0.0001 ? "< 0,0001" : value.toFixed(value < 0.01 ? 4 : 3).replace(".", ","))

async function main() {
  const input = process.argv[2]
  if (!input) {
    console.error("Usage: node scripts/key-mode-margin.mjs ROWS.json")
    process.exit(2)
  }

  const calibration = await import("../lib/audio/key-margin-calibration.ts")
  const { DEFAULT_KEY_VARIANT, DEFAULT_KEY_VARIANT_ID } = await import("../lib/audio/analysis-types.ts")
  const { toCamelot, parseCamelot } = await import("../lib/music/camelot.ts")
  const { classifyKeyRelation } = await import("../lib/audio/key-accuracy.ts")

  const { chromaMethod, keyProfiles } = DEFAULT_KEY_VARIANT
  const all = JSON.parse(readFileSync(input, "utf8")).rows.filter(calibration.isMusicTrack)
  const missing = all.filter((row) => !row.chromaByMethod?.[chromaMethod])
  if (missing.length > 0) {
    console.error(`${missing.length} rows have no ${chromaMethod} chroma: run key-accuracy.mjs with --chroma`)
    process.exit(1)
  }

  const tune = all.filter((row) => calibration.halfOf(row.file) === "tune")
  const test = all.filter((row) => calibration.halfOf(row.file) === "test")

  const withMargin = (margin) => (row) =>
    calibration.keyWithMargin(row, margin, chromaMethod, keyProfiles)
  const plain = withMargin(0)
  const alwaysMinor = (row) => calibration.parallelMinor(plain(row))
  /** Option A of the 07/12 report: the tonic of the default, the mode by majority of the 10 variants. */
  const modeByMajority = (row) => {
    const own = plain(row)
    let minor = 0
    let major = 0
    for (const key of Object.values(row.keyByVariant)) {
      const ring = parseCamelot(toCamelot(key))?.ring
      if (ring === "A") minor += 1
      if (ring === "B") major += 1
    }
    const asMinor = calibration.parallelMinor(own)
    if (minor >= major) return asMinor
    const position = parseCamelot(asMinor)
    return position ? `${((position.num + 2) % 12) + 1}B` : own
  }

  const chosen = calibration.chooseMargin(tune, calibration.MARGIN_GRID, (row, margin) =>
    withMargin(margin)(row)
  )
  const margin = chosen.margin
  const tuned = withMargin(margin)
  const testCurve = calibration.chooseMargin(test, calibration.MARGIN_GRID, (row, m) => withMargin(m)(row))

  const traktorMinor = (rows) => rows.filter((row) => parseCamelot(toCamelot(row.traktorKey))?.ring === "A").length

  const lines = []
  lines.push(
    `# Major margin on ${DEFAULT_KEY_VARIANT_ID}, ${all.length} music tracks`,
    "",
    `Traktor says minor on ${traktorMinor(all)} of ${all.length} (${pct(traktorMinor(all), all.length)}): the base rate.`,
    `Halves by file-name hash: tune ${tune.length} (${pct(traktorMinor(tune), tune.length)} minor), test ${test.length} (${pct(traktorMinor(test), test.length)} minor).`,
    `Margin chosen on the tune half: **${margin}** (grid 0–0.3, step 0.005; smallest of the best).`,
    ""
  )

  const header =
    "| Rule | Exact | Tonic (exact + parallel) | Relative | Fifth | Parallel | Other | Traktor-major right | Traktor-minor right | Balanced | Says minor |\n|---|---|---|---|---|---|---|---|---|---|---|"
  const line = (label, rows, answer) => {
    const t = calibration.tally(rows, answer)
    return `| ${label} | **${t.counts.exact} (${pct(t.counts.exact, t.n)})** | ${t.tonic} (${pct(t.tonic, t.n)}) | ${t.counts.relative} | ${t.counts.fifth} | ${t.counts.parallel} | ${t.counts.other} | ${t.majors.exact}/${t.majors.n} | ${t.minors.exact}/${t.minors.n} | ${pct(calibration.balancedExact(t) * 1000, 1000)} | ${pct(t.saidMinor, t.n)} |`
  }

  for (const [label, rows] of [
    [`Test half (${test.length}), did not choose the margin`, test],
    [`Tune half (${tune.length}), chose the margin`, tune],
    [`All ${all.length}`, all],
  ]) {
    lines.push(`## ${label}`, "", header)
    lines.push(line("Before: margin 0", rows, plain))
    lines.push(line(`After: margin ${margin}`, rows, tuned))
    lines.push(line("Detected tonic, always minor", rows, alwaysMinor))
    lines.push(line("Option A: mode by majority of the 10 variants", rows, modeByMajority))
    const vsBefore = calibration.pairedExact(rows, tuned, plain)
    const vsMinor = calibration.pairedExact(rows, tuned, alwaysMinor)
    lines.push(
      "",
      `Margin against before: +${vsBefore.wins} / −${vsBefore.losses}, p = ${p(vsBefore.p)}. Against always minor: +${vsMinor.wins} / −${vsMinor.losses}, p = ${p(vsMinor.p)}.`,
      ""
    )
  }

  const gap = (row) => calibration.modeGap(row, chromaMethod, keyProfiles)
  lines.push(
    "## How much mode signal there is",
    "",
    `The margin is a threshold on the major-minus-minor correlation gap. As a detector of Traktor's major keys, that gap has an AUC of ${calibration.majorAuc(all, gap).toFixed(2)} on all ${all.length} tracks (tune ${calibration.majorAuc(tune, gap).toFixed(2)}, test ${calibration.majorAuc(test, gap).toFixed(2)}); 0.5 is none. "Balanced" in the tables is the mean of the two "right" rates, which betting on the common mode can't raise.`,
    ""
  )

  lines.push(
    "## The curve",
    "",
    "Exact answers by margin, on each half. Traktor-major right in brackets.",
    "",
    "| Margin | Tune | Test |",
    "|---|---|---|"
  )
  for (const [index, point] of chosen.curve.entries()) {
    if (index % 2 !== 0 && point.margin !== margin) continue
    const other = testCurve.curve[index]
    lines.push(
      `| ${point.margin}${point.margin === margin ? " ←" : ""} | ${point.exact} (${point.majors}) | ${other.exact} (${other.majors}) |`
    )
  }
  lines.push("", `Best margin on the test half alone, for comparison: ${testCurve.margin} (${testCurve.exact} exact).`, "")

  const folders = new Map()
  for (const row of all) {
    const folder = calibration.folderOf(row.file)
    folders.set(folder, [...(folders.get(folder) ?? []), row])
  }
  lines.push(
    "## By folder (all tracks)",
    "",
    "| Folder | Tracks | Traktor minor | Exact before | Exact after | Always minor | Traktor-major right, before → after |",
    "|---|---|---|---|---|---|---|"
  )
  for (const [folder, rows] of [...folders].sort((a, b) => b[1].length - a[1].length)) {
    if (rows.length < 15) continue
    const before = calibration.tally(rows, plain)
    const after = calibration.tally(rows, tuned)
    const minor = calibration.tally(rows, alwaysMinor)
    lines.push(
      `| \`${folder}\` | ${rows.length} | ${pct(traktorMinor(rows), rows.length)} | ${pct(before.counts.exact, rows.length)} | ${pct(after.counts.exact, rows.length)} | ${pct(minor.counts.exact, rows.length)} | ${before.majors.exact} → ${after.majors.exact} of ${before.majors.n} |`
    )
  }
  const small = [...folders].filter(([, rows]) => rows.length < 15)
  lines.push("", `${small.length} folders with fewer than 15 tracks are left out of the table and counted in the totals.`, "")

  const changed = all.filter((row) => plain(row) !== tuned(row))
  lines.push(
    "## What the margin changes",
    "",
    `${changed.length} tracks get another key. Of those, ${changed.filter((row) => classifyKeyRelation(tuned(row), row.traktorKey) === "exact").length} now agree with Traktor and ${changed.filter((row) => classifyKeyRelation(plain(row), row.traktorKey) === "exact").length} stopped agreeing.`,
    ""
  )

  const earTest = process.env.EAR_TEST?.split("|").filter(Boolean) ?? []
  if (earTest.length > 0) {
    lines.push("## The ear-test tracks", "", "| File | Traktor | Before | After |", "|---|---|---|---|")
    for (const name of earTest) {
      const row = all.find((candidate) => path.basename(candidate.file).includes(name))
      lines.push(
        row
          ? `| ${path.basename(row.file)} | ${toCamelot(row.traktorKey)} | ${plain(row)} | ${tuned(row)} |`
          : `| ${name} | not found | | |`
      )
    }
  }

  console.log(lines.join("\n"))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack : error)
    process.exit(1)
  })
}
