/**
 * Writes the two activation emails, in both languages, as HTML and plain-text
 * files — to look at them without sending anything.
 *
 *   node scripts/preview-activation-emails.mjs [output-dir]
 *
 * Nothing here touches the network, Resend or the database: it calls the pure
 * builders in lib/email/activation-emails.ts and writes what they return. The
 * output directory defaults to a fresh one under the system temp folder, and the
 * script prints the paths so they can be opened in a browser (banco MAILS).
 */

import "./register-ts.mjs"

import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

const { buildActivationReminderEmail, buildWelcomeEmail } = await import(
  "../lib/email/activation-emails.ts"
)

const outDir =
  process.argv[2] ?? mkdtempSync(path.join(tmpdir(), "energycurve-activation-emails-"))

mkdirSync(outDir, { recursive: true })

const APP_URL = "https://energycurve.app"

for (const [name, build] of [
  ["welcome", buildWelcomeEmail],
  ["reminder", buildActivationReminderEmail],
]) {
  for (const locale of ["en", "es"]) {
    const email = build({ appUrl: APP_URL, locale })
    const base = path.join(outDir, `${name}-${locale}`)

    writeFileSync(`${base}.html`, email.html)
    writeFileSync(`${base}.txt`, `Subject: ${email.subject}\n\n${email.text}\n`)

    console.log(`${name} ${locale}: ${base}.html  (subject: ${email.subject})`)
  }
}
