import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { emailForLog } from "@/lib/observability/email-for-log"

/**
 * Auth events logged the address in clear (threat model, "Datos personales en
 * logs"; spec F5, "Mails en los eventos de auth"). Since 18 Dec 2026 they log a
 * stable hash and the domain. The source scan below is the guard: the way this
 * comes back is somebody adding `email,` to a log call to debug a login.
 */

const AUTH_SOURCES = [
  "lib/auth/password-auth.ts",
  "lib/auth/password-reset.ts",
  "lib/auth/email-verification.ts",
  "app/auth/callback/route.ts",
]

/** Every `logInfo|logWarn|logError(` call, up to its closing parenthesis. */
function logCalls(source: string): string[] {
  const calls: string[] = []
  const re = /\blog(?:Info|Warn|Error)\(/g
  let match: RegExpExecArray | null

  while ((match = re.exec(source))) {
    let depth = 1
    let i = match.index + match[0].length
    while (i < source.length && depth > 0) {
      if (source[i] === "(") depth++
      if (source[i] === ")") depth--
      i++
    }
    calls.push(source.slice(match.index, i))
  }

  return calls
}

describe("auth log lines carry no email address", () => {
  it.each(AUTH_SOURCES)("%s: no log call has an `email` key", (file) => {
    const source = readFileSync(join(process.cwd(), file), "utf8")
    const calls = logCalls(source)

    expect(calls.length).toBeGreaterThan(0)
    for (const call of calls) {
      // `email,`, `email:`, `{ email }` — but not `emailForLog(` / `emailHash`.
      expect(call, call).not.toMatch(/[{,\s]email\s*[,:}]/)
    }
  })

  it("the telemetry context spread into login/signup failures has no address", () => {
    const source = readFileSync(join(process.cwd(), "lib/auth/password-auth.ts"), "utf8")
    const body = source.slice(
      source.indexOf("async function getAuthTelemetryContext"),
      source.indexOf("export async function persistWorkOSSession")
    )

    expect(body).toContain("emailForLog(email)")
    expect(body).not.toMatch(/^\s*email,\s*$/m)
  })
})

describe("emailForLog", () => {
  it("is stable across case and surrounding spaces, so support can find a person's lines", () => {
    expect(emailForLog(" DJ@Example.com ")).toEqual(emailForLog("dj@example.com"))
  })

  it("keeps the domain and drops the local part", () => {
    const out = emailForLog("someone.private@gmail.com")

    expect(out.emailDomain).toBe("gmail.com")
    expect(out.emailHash).toMatch(/^[0-9a-f]{16}$/)
    expect(JSON.stringify(out)).not.toContain("someone.private")
  })

  it("answers nulls for a missing address instead of hashing the empty string", () => {
    expect(emailForLog("")).toEqual({ emailHash: null, emailDomain: null })
    expect(emailForLog(null)).toEqual({ emailHash: null, emailDomain: null })
  })
})
