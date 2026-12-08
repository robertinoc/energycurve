#!/usr/bin/env node
/**
 * Key-detection accuracy on a real library, from the command line.
 *
 *   node scripts/key-accuracy.mjs --nml "~/Desktop/My Set.nml"
 *   node scripts/key-accuracy.mjs ~/Music/techno            # file tags only
 *   node scripts/key-accuracy.mjs --nml set.nml --json out.json --limit 10
 *
 * Runs the product's own code — the feature worker (lib/audio/
 * analyze-features.worker.ts) and detectKeysByVariant (lib/audio/
 * key-detection.ts) — over every file, for every chroma method × profile set,
 * and compares each answer with two references: Traktor's MUSICAL_KEY (when an
 * NML is given) and the key tag in the file itself. Errors are classified as
 * relative, fifth, parallel or other; see lib/audio/key-accuracy.ts.
 *
 * What differs from the browser is only the decoder: macOS `afconvert`
 * transcodes each file to a temporary float WAV at --rate (default 48000, the
 * rate an AudioContext on a Mac's built-in output decodes at), outside the repo,
 * deleted as soon as it's read. So it needs macOS, or any `afconvert` on PATH.
 *
 * Read-only on the library: audio files and tags are opened for reading, never
 * written, moved or copied anywhere but that temporary WAV. No network, no
 * credentials.
 */

import "./register-ts.mjs"

import { execFile } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)

const AUDIO_EXTENSIONS = new Set([
  ".mp3",
  ".m4a",
  ".aac",
  ".flac",
  ".wav",
  ".aif",
  ".aiff",
])

function usage(message) {
  if (message) {
    console.error(`key-accuracy: ${message}\n`)
  }
  console.error(
    "Usage: node scripts/key-accuracy.mjs [--nml FILE]... [--rate HZ] [--limit N] [--json OUT [--chroma]] [FILE|DIR]..."
  )
  process.exit(2)
}

function expandHome(value) {
  return value.startsWith("~/") ? path.join(process.env.HOME ?? "", value.slice(2)) : value
}

export function parseArgs(argv) {
  const options = { nml: [], inputs: [], rate: 48_000, limit: Infinity, json: null, chroma: false }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    const value = () => {
      const next = argv[index + 1]
      if (next === undefined) {
        usage(`${arg} needs a value`)
      }
      index += 1
      return next
    }

    if (arg === "--nml") {
      options.nml.push(expandHome(value()))
    } else if (arg === "--rate") {
      options.rate = Number.parseInt(value(), 10)
    } else if (arg === "--limit") {
      options.limit = Number.parseInt(value(), 10)
    } else if (arg === "--json") {
      options.json = expandHome(value())
    } else if (arg === "--chroma") {
      // Adds each method's per-window chroma to the --json rows, so a detector
      // setting can be measured later without decoding the library again.
      options.chroma = true
    } else if (arg === "--help" || arg === "-h") {
      usage()
    } else if (arg.startsWith("--")) {
      usage(`unknown option ${arg}`)
    } else {
      options.inputs.push(expandHome(arg))
    }
  }

  if (!Number.isFinite(options.rate) || options.rate < 8_000) {
    usage("--rate must be a sample rate in Hz")
  }
  if (options.chroma && !options.json) {
    usage("--chroma only makes sense with --json")
  }
  if (options.nml.length === 0 && options.inputs.length === 0) {
    usage("give at least one --nml file or one audio file or folder")
  }

  return options
}

function walk(target, into) {
  const stat = statSync(target)
  if (stat.isDirectory()) {
    for (const name of readdirSync(target).sort()) {
      if (!name.startsWith(".")) {
        walk(path.join(target, name), into)
      }
    }
  } else if (AUDIO_EXTENSIONS.has(path.extname(target).toLowerCase())) {
    into.push(target)
  }
}

async function readTagKey(file) {
  try {
    const { parseFile } = await import("music-metadata")
    const tags = await parseFile(file, { duration: false, skipCovers: true })
    return typeof tags.common.key === "string" ? tags.common.key : null
  } catch {
    return null
  }
}

async function decode(file, rate, scratch) {
  const out = path.join(scratch, "decoded.wav")
  try {
    await run("afconvert", ["-f", "WAVE", "-d", `LEF32@${rate}`, file, out], {
      maxBuffer: 1024 * 1024,
    })
    return readFileSync(out)
  } finally {
    rmSync(out, { force: true })
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))

  const { readNmlReferences, summarizeKeyAccuracy, compareReferences, formatKeyAccuracyTable, KEY_RELATIONS } =
    await import("../lib/audio/key-accuracy.ts")
  const { DEFAULT_KEY_VARIANT } = await import("../lib/audio/analysis-types.ts")
  const { decodeWav } = await import("../lib/audio/wav.ts")
  const { chromaVariantsOffline } = await import("../lib/audio/offline-keys.ts")
  const { detectKeysByVariant } = await import("../lib/audio/key-detection.ts")

  /** Absolute path → Traktor key. */
  const traktorByPath = new Map()
  const files = []
  /**
   * The same track is often in a library more than once — a copy per set
   * folder. Counted once, by name and size, or a duplicated track would weigh
   * double in every percentage.
   */
  const seen = new Set()
  let missing = 0
  let copies = 0

  const add = (file, traktorKey) => {
    const identity = `${path.basename(file)}\0${statSync(file).size}`
    if (seen.has(identity)) {
      copies += 1
      return
    }
    seen.add(identity)
    files.push(file)
    traktorByPath.set(file, traktorKey)
  }

  for (const nml of options.nml) {
    for (const reference of readNmlReferences(readFileSync(nml, "utf8"))) {
      const found = reference.paths.find((candidate) => existsSync(candidate))
      if (found) {
        add(found, reference.traktorKey)
      } else {
        missing += 1
      }
    }
  }

  for (const input of options.inputs) {
    const found = []
    walk(input, found)
    for (const file of found) {
      add(file, null)
    }
  }

  const selected = files.slice(0, options.limit)
  const scratch = mkdtempSync(path.join(tmpdir(), "key-accuracy-"))
  const rows = []
  const startedAt = Date.now()

  try {
    for (const [index, file] of selected.entries()) {
      const row = {
        file,
        traktorKey: traktorByPath.get(file) ?? null,
        tagKey: await readTagKey(file),
        keyByVariant: {},
        error: null,
      }

      try {
        const { channels, sampleRate } = decodeWav(await decode(file, options.rate, scratch))
        const variants = await chromaVariantsOffline(channels, sampleRate)
        row.keyByVariant = detectKeysByVariant(variants)
        if (options.chroma) {
          row.chromaByMethod = Object.fromEntries(
            Object.entries(variants).map(([method, variant]) => [
              method,
              {
                chroma: variant.chroma.map((value) => Number(value.toFixed(5))),
                segments: variant.chromaSegments.map((segment) =>
                  segment.map((value) => Number(value.toFixed(5)))
                ),
              },
            ])
          )
        }
      } catch (error) {
        row.error = error instanceof Error ? error.message : String(error)
      }

      rows.push(row)
      console.error(
        `[${index + 1}/${selected.length}] ${path.basename(file)}${row.error ? `  ERROR ${row.error}` : ""}`
      )
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }

  const analysed = rows.filter((row) => row.error === null).length
  const lines = [
    `Files: ${selected.length} analysed (${analysed} ok, ${selected.length - analysed} failed)` +
      (copies > 0 ? `; ${copies} duplicate copies skipped` : "") +
      (missing > 0 ? `; ${missing} NML entries not found on disk` : ""),
    `Decoded at ${options.rate} Hz by afconvert; ${Math.round((Date.now() - startedAt) / 1000)} s.`,
    `Product default: ${DEFAULT_KEY_VARIANT.chromaMethod} + ${DEFAULT_KEY_VARIANT.keyProfiles}, major margin ${DEFAULT_KEY_VARIANT.majorMargin} (lib/audio/analysis-types.ts; the margin applies to every row).`,
  ]

  const agreement = compareReferences(rows)
  if (agreement.both > 0) {
    lines.push(
      "",
      `## References against each other (${agreement.both} files with both)`,
      "",
      KEY_RELATIONS.map((relation) => `${relation} ${agreement.counts[relation]}`).join(" · ")
    )
  }

  for (const [source, label] of [
    ["traktor", "Traktor's key (NML MUSICAL_KEY)"],
    ["tag", "the file's own key tag"],
  ]) {
    const summaries = summarizeKeyAccuracy(rows, source)
    if (summaries.length === 0 || summaries.every((summary) => summary.comparable === 0)) {
      continue
    }
    lines.push("", `## Against ${label}`, "", formatKeyAccuracyTable(summaries))
  }

  console.log(lines.join("\n"))

  if (options.json) {
    writeFileSync(options.json, `${JSON.stringify({ rate: options.rate, rows }, null, 2)}\n`)
    console.error(`Rows written to ${options.json}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.stack : error)
    process.exit(1)
  })
}
