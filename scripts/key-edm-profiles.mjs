#!/usr/bin/env node
/**
 * Option C of docs/key-accuracy-mode-2026-12-08.md: key profiles derived from
 * electronic music instead of Temperley's or Krumhansl's, measured on rows
 * saved by `scripts/key-accuracy.mjs --json OUT --chroma`.
 *
 *   node scripts/key-edm-profiles.mjs filas-con-croma.json
 *
 * The profiles are derived from the library itself (lib/audio/
 * key-profile-derivation.ts says why not from the publications) on the tune
 * half of the tracks; every choice — which chroma method, which profile — is
 * made on that half, and the result is reported on the test half, next to
 * three references: "detected tonic, always minor", Traktor's base rate of
 * minor keys, and the product default (DEFAULT_KEY_VARIANT, margin 0).
 * No audio is read and nothing is written: the chroma in the rows is enough.
 */

import "./register-ts.mjs"

import { readFileSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const pct = (part, whole) => (whole === 0 ? "—" : `${Math.round((100 * part) / whole)} %`)
const p = (value) => (value < 0.0001 ? "< 0,0001" : value.toFixed(value < 0.01 ? 4 : 3).replace(".", ","))
const dec = (value, digits = 2) => value.toFixed(digits).replace(".", ",")

/** A margin no correlation gap can reach: majors never win, so the answer is the best minor key. */
const MINOR_ONLY_MARGIN = 2

async function main() {
  const input = process.argv[2]
  if (!input) {
    console.error("Usage: node scripts/key-edm-profiles.mjs ROWS.json")
    process.exit(2)
  }

  const calibration = await import("../lib/audio/key-margin-calibration.ts")
  const derivation = await import("../lib/audio/key-profile-derivation.ts")
  const { DEFAULT_KEY_VARIANT, CHROMA_METHODS } = await import("../lib/audio/analysis-types.ts")
  const { KEY_PROFILES } = await import("../lib/audio/key-detection.ts")
  const { toCamelot, parseCamelot } = await import("../lib/music/camelot.ts")
  const { classifyKeyRelation } = await import("../lib/audio/key-accuracy.ts")

  const json = JSON.parse(readFileSync(input, "utf8"))
  const all = CHROMA_METHODS.reduce(
    (rows, method) => derivation.loadChromaRows({ rows }, method),
    json.rows
  )
  const tune = all.filter((row) => calibration.halfOf(row.file) === "tune")
  const test = all.filter((row) => calibration.halfOf(row.file) === "test")

  // ── Candidates: every chroma method × (two published sets + three derived from `source`).
  const buildCandidates = (source) => {
    const derived = {}
    const candidates = []
    for (const method of CHROMA_METHODS) {
      for (const name of Object.keys(KEY_PROFILES)) {
        candidates.push({ id: `${method}|${name}`, method, profiles: name })
      }
      const mean = derivation.deriveProfiles(source, method, "mean")
      const median = derivation.deriveProfiles(source, method, "median")
      const gated = { ...derivation.gateProfiles(median), tracks: median.tracks }
      derived[method] = { mean, median, gated }
      candidates.push({ id: `${method}|derived-mean`, method, profiles: mean })
      candidates.push({ id: `${method}|derived-median`, method, profiles: median })
      candidates.push({ id: `${method}|derived-median-gated`, method, profiles: gated })
    }
    return { derived, candidates }
  }
  const { derived, candidates } = buildCandidates(tune)

  const answerOf = (candidate, margin = 0) => (row) =>
    calibration.keyWithMargin(row, margin, candidate.method, candidate.profiles)
  const aucOf = (candidate, rows) =>
    calibration.majorAuc(rows, (row) => calibration.modeGap(row, candidate.method, candidate.profiles))

  const defaultCandidate = candidates.find(
    (candidate) => candidate.id === `${DEFAULT_KEY_VARIANT.chromaMethod}|${DEFAULT_KEY_VARIANT.keyProfiles}`
  )
  const plain = answerOf(defaultCandidate)
  const alwaysMinor = (row) => calibration.parallelMinor(plain(row))

  // ── The choice, on the tune half only: best balanced, then best exact, then list order.
  const choose = (rows, pool) => {
    const scored = pool.map((candidate) => {
      const t = calibration.tally(rows, answerOf(candidate))
      return { candidate, balanced: calibration.balancedExact(t), exact: t.counts.exact }
    })
    return {
      scored,
      byBalanced: [...scored].sort((a, b) => b.balanced - a.balanced || b.exact - a.exact)[0].candidate,
      byExact: [...scored].sort((a, b) => b.exact - a.exact || b.balanced - a.balanced)[0].candidate,
    }
  }
  const { scored, byBalanced: chosen, byExact: chosenByExact } = choose(tune, candidates)
  /** Paired on the tonic (exact or parallel) instead of the exact key. */
  const tonicRight = (answer, row) => {
    const relation = classifyKeyRelation(answer(row), row.traktorKey)
    return relation === "exact" || relation === "parallel"
  }
  const pairedTonic = (rows, a, b) => {
    let wins = 0
    let losses = 0
    for (const row of rows) {
      const left = tonicRight(a, row)
      const right = tonicRight(b, row)
      if (left && !right) wins += 1
      if (right && !left) losses += 1
    }
    return { wins, losses, p: calibration.signTest(wins, losses) }
  }
  const sameChromaDerived = candidates.find(
    (candidate) => candidate.id === `${DEFAULT_KEY_VARIANT.chromaMethod}|derived-median`
  )
  const minorOnly = (candidate) => ({ ...candidate, id: `${candidate.id}, minor only`, margin: MINOR_ONLY_MARGIN })

  const traktorMinor = (rows) => rows.filter((row) => parseCamelot(toCamelot(row.traktorKey))?.ring === "A").length

  const lines = []
  lines.push(
    `# Option C: derived key profiles, ${all.length} music tracks`,
    "",
    `Traktor says minor on ${traktorMinor(all)} of ${all.length} (${pct(traktorMinor(all), all.length)}): the base rate.`,
    `Halves by file-name hash: tune ${tune.length} (${pct(traktorMinor(tune), tune.length)} minor), test ${test.length} (${pct(traktorMinor(test), test.length)} minor).`,
    `Profiles derived from the tune half only (${derived.wide.median.tracks.major} major + ${derived.wide.median.tracks.minor} minor tracks).`,
    `Chosen on the tune half by balanced agreement: **${chosen.id}**. By exact agreement it would be: ${chosenByExact.id}.`,
    ""
  )

  const header =
    "| Rule | Exact | Tonic | Relative | Fifth | Parallel | Other | Traktor-major right | Traktor-minor right | Balanced | Mode AUC | Says minor | vs default (+/−, p) | vs always minor (+/−, p) |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"
  const line = (label, rows, rule) => {
    const answer = answerOf(rule, rule.margin ?? 0)
    const t = calibration.tally(rows, rule.answer ?? answer)
    const auc = rule.answer || rule.margin ? "—" : dec(aucOf(rule, rows))
    const paired = calibration.pairedExact(rows, rule.answer ?? answer, plain)
    const versus = rule === defaultCandidate ? "—" : `+${paired.wins} / −${paired.losses}, p = ${p(paired.p)}`
    const pairedMinor = calibration.pairedExact(rows, rule.answer ?? answer, alwaysMinor)
    const versusMinor =
      rule.answer === alwaysMinor ? "—" : `+${pairedMinor.wins} / −${pairedMinor.losses}, p = ${p(pairedMinor.p)}`
    return `| ${label} | **${t.counts.exact} (${pct(t.counts.exact, t.n)})** | ${t.tonic} (${pct(t.tonic, t.n)}) | ${t.counts.relative} | ${t.counts.fifth} | ${t.counts.parallel} | ${t.counts.other} | ${t.majors.exact}/${t.majors.n} | ${t.minors.exact}/${t.minors.n} | ${pct(calibration.balancedExact(t) * 1000, 1000)} | ${auc} | ${pct(t.saidMinor, t.n)} | ${versus} | ${versusMinor} |`
  }

  const rules = [
    [`Default: ${defaultCandidate.id}, margin 0`, defaultCandidate],
    ["Detected tonic, always minor", { answer: alwaysMinor }],
    [`Chosen (balanced): ${chosen.id}`, chosen],
    ...(chosenByExact !== chosen ? [[`Chosen (exact): ${chosenByExact.id}`, chosenByExact]] : []),
    ...(sameChromaDerived !== chosen && sameChromaDerived !== chosenByExact
      ? [[`Same chroma as default: ${sameChromaDerived.id}`, sameChromaDerived]]
      : []),
    [`${chosen.id}, minor only`, minorOnly(chosen)],
    [`${defaultCandidate.id}, minor only`, minorOnly(defaultCandidate)],
  ]

  for (const [label, rows] of [
    [`Test half (${test.length}): chose nothing, derived nothing`, test],
    [`Tune half (${tune.length}): derived the profiles and made the choice`, tune],
    [`All ${all.length}`, all],
  ]) {
    lines.push(`## ${label}`, "", `Base rate: Traktor minor on ${traktorMinor(rows)} of ${rows.length} (${pct(traktorMinor(rows), rows.length)}).`, "", header)
    for (const [ruleLabel, rule] of rules) {
      lines.push(line(ruleLabel, rows, rule))
    }
    const tonicVsDefault = pairedTonic(rows, answerOf(chosen), plain)
    lines.push(
      "",
      `Tonic, ${chosen.id} against the default: +${tonicVsDefault.wins} / −${tonicVsDefault.losses}, p = ${p(tonicVsDefault.p)}.`,
      ""
    )
  }

  // ── The same procedure with the halves swapped: derive and choose on the test half, measure on the tune half.
  {
    const swapped = buildCandidates(test)
    const pick = choose(test, swapped.candidates).byBalanced
    const t = calibration.tally(tune, answerOf(pick))
    const d = calibration.tally(tune, plain)
    const m = calibration.tally(tune, alwaysMinor)
    const vsDefault = calibration.pairedExact(tune, answerOf(pick), plain)
    const vsMinor = calibration.pairedExact(tune, answerOf(pick), alwaysMinor)
    const tonic = pairedTonic(tune, answerOf(pick), plain)
    lines.push(
      "## Halves swapped (derive and choose on the test half, measure on the tune half)",
      "",
      `Chosen: **${pick.id}**. On the ${tune.length} tune tracks: exact ${t.counts.exact} (${pct(t.counts.exact, t.n)}) against default ${d.counts.exact} and always minor ${m.counts.exact}; tonic ${t.tonic} (${pct(t.tonic, t.n)}) against ${d.tonic}; Traktor-major right ${t.majors.exact}/${t.majors.n} against ${d.majors.exact}; balanced ${pct(calibration.balancedExact(t) * 1000, 1000)} against ${pct(calibration.balancedExact(d) * 1000, 1000)} (always minor ${pct(calibration.balancedExact(m) * 1000, 1000)}); mode AUC ${dec(aucOf(pick, tune))} against ${dec(aucOf(defaultCandidate, tune))}.`,
      `Exact against default +${vsDefault.wins} / −${vsDefault.losses}, p = ${p(vsDefault.p)}; against always minor +${vsMinor.wins} / −${vsMinor.losses}, p = ${p(vsMinor.p)}; tonic against default +${tonic.wins} / −${tonic.losses}, p = ${p(tonic.p)}.`,
      ""
    )
  }

  lines.push(
    "## Every candidate",
    "",
    "The choice read only the tune columns. Test columns are shown so the cost of choosing is visible.",
    "",
    "| Candidate | Tune exact | Tune balanced | Tune AUC | Test exact | Test balanced | Test AUC | Test majors right |",
    "|---|---|---|---|---|---|---|---|"
  )
  for (const { candidate, balanced, exact } of scored) {
    const t = calibration.tally(test, answerOf(candidate))
    lines.push(
      `| ${candidate.id}${candidate === chosen ? " ←" : ""} | ${exact} | ${pct(balanced * 1000, 1000)} | ${dec(aucOf(candidate, tune))} | ${t.counts.exact} | ${pct(calibration.balancedExact(t) * 1000, 1000)} | ${dec(aucOf(candidate, test))} | ${t.majors.exact}/${t.majors.n} |`
    )
  }
  lines.push("")

  const folders = new Map()
  for (const row of test) {
    const folder = calibration.folderOf(row.file)
    folders.set(folder, [...(folders.get(folder) ?? []), row])
  }
  lines.push(
    "## By folder (test half only)",
    "",
    "| Folder | Tracks | Traktor minor | Default exact | Always minor | Chosen exact | Traktor-major right, default → chosen |",
    "|---|---|---|---|---|---|---|"
  )
  for (const [folder, rows] of [...folders].sort((a, b) => b[1].length - a[1].length)) {
    if (rows.length < 10) continue
    const before = calibration.tally(rows, plain)
    const minor = calibration.tally(rows, alwaysMinor)
    const after = calibration.tally(rows, answerOf(chosen))
    lines.push(
      `| \`${folder}\` | ${rows.length} | ${pct(traktorMinor(rows), rows.length)} | ${pct(before.counts.exact, rows.length)} | ${pct(minor.counts.exact, rows.length)} | ${pct(after.counts.exact, rows.length)} | ${before.majors.exact} → ${after.majors.exact} of ${before.majors.n} |`
    )
  }
  const small = [...folders].filter(([, rows]) => rows.length < 10)
  lines.push("", `${small.length} folders with fewer than 10 test tracks are left out of the table and counted in the totals.`, "")

  const degrees = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"]
  const show = (label, pair) => [
    `| ${label} major | ${pair.major.map((value) => dec(value)).join(" | ")} |`,
    `| ${label} minor | ${pair.minor.map((value) => dec(value)).join(" | ")} |`,
  ]
  lines.push(
    "## The derived profiles (tune half, scaled to a maximum of 1)",
    "",
    `| Profile | ${degrees.join(" | ")} |`,
    `|---|${degrees.map(() => "---").join("|")}|`,
    ...show(`${DEFAULT_KEY_VARIANT.chromaMethod} median`, derived[DEFAULT_KEY_VARIANT.chromaMethod].median),
    ...show(`${DEFAULT_KEY_VARIANT.chromaMethod} mean`, derived[DEFAULT_KEY_VARIANT.chromaMethod].mean),
    ...(typeof chosen.profiles === "string" ||
    chosen.profiles === derived[DEFAULT_KEY_VARIANT.chromaMethod].median ||
    chosen.profiles === derived[DEFAULT_KEY_VARIANT.chromaMethod].mean
      ? []
      : show(chosen.id, chosen.profiles)),
    ""
  )

  const earTest = process.env.EAR_TEST?.split("|").filter(Boolean) ?? []
  if (earTest.length > 0) {
    lines.push(
      "## The ear-test tracks",
      "",
      `| File | Half | Traktor | Default | ${chosen.id} | ${chosen.id}, minor only |`,
      "|---|---|---|---|---|---|"
    )
    for (const name of earTest) {
      const row = all.find((candidate) => path.basename(candidate.file).toLowerCase().includes(name.toLowerCase()))
      lines.push(
        row
          ? `| ${path.basename(row.file)} | ${calibration.halfOf(row.file)} | ${toCamelot(row.traktorKey)} | ${plain(row)} | ${answerOf(chosen)(row)} | ${answerOf(chosen, MINOR_ONLY_MARGIN)(row)} |`
          : `| ${name} | not found | | | | |`
      )
    }
    lines.push("")
  }

  console.log(lines.join("\n"))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack : error)
    process.exit(1)
  })
}
