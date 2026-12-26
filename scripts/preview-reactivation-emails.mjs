/**
 * Writes the two reactivation emails, in both languages, as HTML and plain-text
 * files, to look at them without sending anything. Same shape as
 * scripts/preview-activation-emails.mjs: pure builders, no network, no database.
 *
 *   node scripts/preview-reactivation-emails.mjs [output-dir]
 */

import "./register-ts.mjs"

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const { buildReactivationEmail } = await import("../lib/email/reactivation-emails.ts")
const { REACTIVATION_GROUPS } = await import("../lib/email/reactivation-audience.ts")

const outDir =
  process.argv[2] ?? mkdtempSync(path.join(tmpdir(), "energycurve-reactivation-emails-"))

mkdirSync(outDir, { recursive: true })

for (const group of REACTIVATION_GROUPS) {
  for (const locale of ["en", "es"]) {
    const email = buildReactivationEmail({ group, locale, appUrl: "https://energycurve.app" })
    const base = path.join(outDir, `${group}-${locale}`)

    writeFileSync(`${base}.html`, email.html)
    writeFileSync(`${base}.txt`, `Subject: ${email.subject}\n\n${email.text}\n`)

    console.log(`${group} ${locale}: ${base}.html  (subject: ${email.subject})`)
  }
}
