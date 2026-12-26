import { execFile } from "node:child_process"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { join } from "node:path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  ACTIVATION_REMINDER_CLAIM,
  EXCLUSION_REASONS,
  REACTIVATION_GROUPS,
  REACTIVATION_INACTIVE_DAYS,
  REACTIVATION_MIN_ACCOUNT_AGE_DAYS,
  classifyForReactivation,
  countReactivation,
  type ExclusionReason,
  type ReactivationAccount,
} from "@/lib/email/reactivation-audience"
import {
  REACTIVATION_EMAIL_COPY,
  buildReactivationEmail,
  isReactivationEmailsEnabled,
} from "@/lib/email/reactivation-emails"
import { REMINDER_CLAIM } from "@/services/activation-email-service"

/**
 * The reactivation emails: who is in each group, what the texts say, and that
 * the script counts without sending or printing anybody.
 */

const ROOT = process.cwd()
const SCRIPT = join(ROOT, "scripts/reactivation-emails.mjs")
const NOW = new Date("2026-12-26T12:00:00.000Z")
const daysAgo = (days: number, from = NOW) =>
  new Date(from.getTime() - days * 24 * 60 * 60 * 1000).toISOString()

/** Signed up long ago, nothing in the account, nothing against writing to them. */
const base: ReactivationAccount = {
  email: "dj@some-label.net",
  createdAt: daysAgo(90),
  plan: "free",
  planStatus: null,
  preferredLocale: null,
  lastSeenAt: null,
  suspendedAt: null,
  deletionRequestedAt: null,
  optedOutAt: null,
  hasObjection: false,
  hasOpenPrivacyRequest: false,
  isAdmin: false,
  isComplimentary: false,
  gotActivationReminder: false,
  gotReactivation: false,
  playlistCount: 0,
  analysisCount: 0,
  lastAnalysisAt: null,
}

const left: ReactivationAccount = {
  ...base,
  playlistCount: 1,
  analysisCount: 2,
  lastAnalysisAt: daysAgo(60),
  lastSeenAt: daysAgo(45),
}

const verdict = (account: ReactivationAccount) => classifyForReactivation(account, NOW)

describe("the groups", () => {
  it("never created: no playlist and no analysis, seen or not", () => {
    expect(verdict(base).group).toBe("never_created")
    expect(verdict({ ...base, lastSeenAt: daysAgo(40) }).group).toBe("never_created")
  })

  it("analysed and left: an analysis, and no visit inside the window", () => {
    expect(verdict(left).group).toBe("analysed_and_left")
  })

  it("draws the line exactly at the backstage's active window", () => {
    const seen = (days: number) => verdict({ ...left, lastSeenAt: daysAgo(days) })

    expect(seen(REACTIVATION_INACTIVE_DAYS).group).toBe("analysed_and_left")
    expect(seen(REACTIVATION_INACTIVE_DAYS - 0.01).reason).toBe("still_active")
  })

  it("does not read an unknown last visit as somebody who left", () => {
    expect(verdict({ ...left, lastSeenAt: null }).reason).toBe("last_visit_unknown")
  })

  it("takes a recent analysis as a sign of life, visit on record or not", () => {
    const recent = { ...left, lastAnalysisAt: daysAgo(3) }

    expect(verdict(recent).reason).toBe("still_active")
    expect(verdict({ ...recent, lastSeenAt: null }).reason).toBe("still_active")
  })

  it("a set that was never analysed is in neither group", () => {
    expect(verdict({ ...base, playlistCount: 1 }).reason).toBe("neither_group")
  })

  it("puts every account in one place only, so the counts add up", () => {
    // Every combination of the four facts the groups are made of.
    const accounts = [0, 1].flatMap((playlistCount) =>
      [0, 2].flatMap((analysisCount) =>
        [null, daysAgo(2), daysAgo(200)].flatMap((lastSeenAt) =>
          ["en", "es", null].map((preferredLocale) => ({
            ...base,
            playlistCount,
            analysisCount,
            lastSeenAt,
            preferredLocale,
            lastAnalysisAt: analysisCount > 0 ? daysAgo(100) : null,
          }))
        )
      )
    )
    const counts = countReactivation(accounts, NOW)
    const recipients = REACTIVATION_GROUPS.flatMap((group) =>
      Object.values(counts.recipients[group])
    )
    const total = [...recipients, ...Object.values(counts.excluded)].reduce((a, b) => a + b, 0)

    expect(recipients.every((count) => count > 0)).toBe(true)
    expect(total).toBe(accounts.length)
  })

  it("counts by stored language, and says how many never chose one", () => {
    const counts = countReactivation(
      [base, { ...base, preferredLocale: "es" }, { ...left, preferredLocale: "es" }],
      NOW
    )

    expect(counts.recipients.never_created).toEqual({ en: 1, es: 1 })
    expect(counts.recipients.analysed_and_left).toEqual({ en: 0, es: 1 })
    expect(counts.localeUnset).toBe(1)
  })
})

describe("who is left out", () => {
  const cases: [ExclusionReason, Partial<ReactivationAccount>][] = [
    ["suspended", { suspendedAt: daysAgo(1) }],
    ["deletion_pending", { deletionRequestedAt: daysAgo(1) }],
    ["opted_out", { optedOutAt: daysAgo(1) }],
    ["privacy_objection", { hasObjection: true }],
    ["privacy_request_open", { hasOpenPrivacyRequest: true }],
    ["admin", { isAdmin: true }],
    ["complimentary", { isComplimentary: true }],
    ["test_address", { email: "scale-seed-7-1@example.com" }],
    ["test_address", { email: "E2E-pro@energycurve.app" }],
    ["test_address", { email: "someone+e2e@mail.net" }],
    ["paying", { plan: "pro", planStatus: "active" }],
    ["paying", { plan: "pro_plus", planStatus: "past_due" }],
    ["already_sent", { gotReactivation: true }],
    ["promised_no_more", { gotActivationReminder: true }],
    ["recent_signup", { createdAt: daysAgo(REACTIVATION_MIN_ACCOUNT_AGE_DAYS - 0.01) }],
    ["recent_signup", { createdAt: "not a date" }],
  ]

  it.each(cases)("%s: %j, from both groups", (reason, change) => {
    expect(verdict({ ...base, ...change })).toEqual({ group: null, reason })
    expect(verdict({ ...left, ...change })).toEqual({ group: null, reason })
  })

  it("covers every reason in this file", () => {
    const covered = new Set<string>([
      ...cases.map(([reason]) => reason),
      "neither_group",
      "still_active",
      "last_visit_unknown",
    ])

    expect([...EXCLUSION_REASONS].filter((reason) => !covered.has(reason))).toEqual([])
  })

  it("judges somebody who cancelled as the free account they are", () => {
    expect(verdict({ ...left, plan: "pro", planStatus: "canceled" }).group).toBe(
      "analysed_and_left"
    )
  })

  it("reads the mark the activation reminder really writes", () => {
    expect(ACTIVATION_REMINDER_CLAIM).toBe(REMINDER_CLAIM)
  })

  it("uses the disposable-address rule of verify-deletion.mjs, whole", () => {
    const source = readFileSync(join(ROOT, "scripts/verify-deletion.mjs"), "utf8")
    const rule = /const ok =([\s\S]*?)\n\n/.exec(source)?.[1] ?? ""

    expect(rule.split("||").map((part) => part.trim())).toEqual([
      'email.endsWith("@example.com")',
      'email.includes("+e2e")',
      'email.includes("+test")',
      "/^e2e-/.test(email)",
    ])
  })
})

describe("the texts", () => {
  const all = REACTIVATION_GROUPS.flatMap((group) =>
    (["en", "es"] as const).map((locale) => ({
      where: `${group}.${locale}`,
      locale,
      copy: REACTIVATION_EMAIL_COPY[group][locale],
      email: buildReactivationEmail({ group, locale, appUrl: "https://energycurve.app" }),
    }))
  )

  it("are four different emails", () => {
    expect(new Set(all.map((one) => one.email.subject)).size).toBe(4)
  })

  it.each(all)("$where: no long dashes, no opening question mark", ({ email }) => {
    // The template's HTML comment has a dash no reader sees.
    const visible = email.html.replace(/<!--[\s\S]*?-->/g, "")

    for (const body of [email.subject, visible, email.text]) {
      expect(body).not.toMatch(/[—–¿]/)
    }
  })

  it.each(all)("$where: one button, on our domain, and the shared footer", ({ email, copy }) => {
    expect(email.html.match(/<a /g)).toHaveLength(1)
    expect(email.html).toContain(`href="https://energycurve.app${copy.path}"`)
    expect(email.html).toContain("operated by StageLink LLC")
    expect(email.text).toContain("operated by StageLink LLC")
  })

  it.each(all)("$where: says nothing about plans, prices or urgency", ({ email }) => {
    expect(email.text).not.toMatch(
      /\b(pro\+?|free|gratis|plan|planes|price|precio|discount|descuento|offer|oferta|last chance|última|hurry|ahora mismo)\b/i
    )
  })

  it.each(all)("$where: does not promise a link that does not exist", ({ email, locale }) => {
    expect(email.text).not.toMatch(/unsubscribe|dar(te|se)? de baja|click here/i)
    expect(email.text).toMatch(locale === "en" ? /reply and tell us/ : /respondé y avisanos/)
  })

  it("name the Account section that really stores the objection", () => {
    const dashboard = readFileSync(join(ROOT, "lib/content/dashboard-copy.ts"), "utf8")

    for (const [locale, heading] of [
      ["en", "Other requests about your data"],
      ["es", "Otros pedidos sobre tus datos"],
    ] as const) {
      expect(dashboard).toContain(`${locale}: "${heading}"`)
      expect(REACTIVATION_EMAIL_COPY.never_created[locale].footnote).toContain(heading)
    }
  })

  it("use the product's Spanish", () => {
    for (const { copy } of all.filter((one) => one.locale === "es")) {
      const text = [copy.subject, copy.preview, copy.heading, ...copy.paragraphs, copy.button, copy.footnote].join(" ")

      expect(text).not.toMatch(/\b(tracks?|key|puedes|tienes|quieres|prefieres|responde)\b/i)
      expect(text).toMatch(/\b(importalo|exportalo)\b/)
      expect(text).toMatch(/\btemas?\b/)
    }
  })
})

describe("the flag", () => {
  afterEach(() => vi.unstubAllEnvs())

  it.each([undefined, "", "false", "1", "TRUE", " true"])("is off for %j", (value) => {
    vi.stubEnv("REACTIVATION_EMAILS_ENABLED", value)
    expect(isReactivationEmailsEnabled()).toBe(false)
  })

  it('is on only for "true"', () => {
    vi.stubEnv("REACTIVATION_EMAILS_ENABLED", "true")
    expect(isReactivationEmailsEnabled()).toBe(true)
  })
})

describe("nothing can send it", () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((entry) => {
      const full = join(dir, entry)
      return statSync(full).isDirectory() ? files(full) : [full]
    })
  }

  it("no route, service or cron knows these emails exist", () => {
    const users = ["app", "services", "components", "vercel.json"]
      .map((name) => join(ROOT, name))
      .filter(existsSync)
      .flatMap((path) => (statSync(path).isDirectory() ? files(path) : [path]))
      .filter((file) => /reactivation/i.test(readFileSync(file, "utf8")))

    expect(users).toEqual([])
  })

  it("neither script imports a sender or names Resend", () => {
    for (const name of ["reactivation-emails.mjs", "preview-reactivation-emails.mjs"]) {
      const source = readFileSync(join(ROOT, "scripts", name), "utf8")
      expect(source).not.toMatch(/send-email|resend|sendTransactionalEmail/i)
    }
  })
})

/**
 * The script itself, as a process, against a fake PostgREST. What it asks for
 * is recorded, so "only reads" is observed; what the fake holds is full of
 * addresses, so "prints none" is too.
 */
describe("scripts/reactivation-emails.mjs", () => {
  interface Table {
    rows: Record<string, unknown>[]
  }

  let server: Server
  let url: string
  let requests: { method: string; path: string }[]
  let tables: Record<string, Table>
  let hasOptOutColumn: boolean
  let failing: string | null

  const ago = (days: number) => daysAgo(days, new Date())
  const profile = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    email: `${id}@private-person.net`,
    created_at: ago(120),
    plan: "free",
    plan_status: null,
    preferred_locale: "en",
    last_seen_at: null,
    suspended_at: null,
    deletion_requested_at: null,
    ...extra,
  })

  beforeEach(async () => {
    requests = []
    hasOptOutColumn = false
    failing = null
    tables = {
      profiles: {
        rows: [
          profile("id-empty-en"),
          profile("id-empty-es", { preferred_locale: "es" }),
          profile("id-gone-es", { preferred_locale: "es", last_seen_at: ago(50) }),
          profile("id-unseen"),
          profile("id-objector"),
          profile("id-reminded"),
          profile("id-courtesy"),
          profile("id-boss"),
          profile("id-out", { lifecycle_emails_opted_out_at: ago(5) }),
        ],
      },
      playlists: { rows: ["id-gone-es", "id-unseen"].map((id) => ({ id: `p-${id}`, user_id: id })) },
      analyses: {
        rows: ["id-gone-es", "id-unseen"].map((id) => ({
          id: `a-${id}`,
          user_id: id,
          created_at: ago(60),
        })),
      },
      privacy_requests: {
        rows: [{ id: "r1", profile_id: "id-objector", kind: "object", status: "answered" }],
      },
      feature_usage: {
        rows: [{ id: "u1", profile_id: "id-reminded", capability: "lifecycle_email.activation_reminder" }],
      },
    }

    server = createServer((request, response) => {
      const parsed = new URL(request.url ?? "/", "http://fake")
      const table = parsed.pathname.split("/").pop() ?? ""
      const reply = (status: number, body: unknown) => {
        response.writeHead(status, { "content-type": "application/json" })
        response.end(JSON.stringify(body))
      }

      requests.push({ method: request.method ?? "", path: request.url ?? "" })

      if (failing === table) {
        reply(400, { code: "22P02", message: "bad row: id-empty-en@private-person.net" })
        return
      }

      if (
        !hasOptOutColumn &&
        parsed.searchParams.get("select")?.includes("lifecycle_emails_opted_out_at")
      ) {
        reply(400, { code: "42703", message: "column does not exist" })
        return
      }

      const from = Number(parsed.searchParams.get("offset") ?? 0)
      const limit = Number(parsed.searchParams.get("limit") ?? 1000)
      const page = tables[table].rows.slice(from, from + Math.min(limit, 1000))
      // Like the real one: a column that does not exist is in no row.
      reply(
        200,
        hasOptOutColumn
          ? page
          : page.map((row) => ({ ...row, lifecycle_emails_opted_out_at: undefined }))
      )
    })

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterEach(() => new Promise((resolve) => server.close(resolve)))

  function run(args: string[], env: Record<string, string> = {}) {
    return new Promise<{ code: number; output: string }>((resolve) => {
      execFile(
        process.execPath,
        ["--no-warnings", SCRIPT, ...args],
        {
          env: {
            NODE_ENV: "test",
            PATH: process.env.PATH,
            SUPABASE_URL: url,
            SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
            // Set so that a sender, if one ever appeared here, would be live.
            RESEND_API_KEY: "test",
            RESEND_FROM_EMAIL: "from@energycurve.app",
            ...env,
          },
        },
        (error, stdout, stderr) =>
          resolve({ code: Number(error?.code ?? 0), output: stdout + stderr })
      )
    })
  }

  const count = (output: string, label: string) =>
    Number(output.split("\n").find((line) => line.includes(label))?.trim().split(/\s+/)[0])

  it("refuses without --dry-run, and does not even read", async () => {
    const { code, output } = await run([])

    expect(code).toBe(1)
    expect(output).toContain("REACTIVATION_EMAILS_ENABLED")
    expect(requests).toEqual([])
  }, 30_000)

  it("still sends nothing with the flag on", async () => {
    const { code, output } = await run([], { REACTIVATION_EMAILS_ENABLED: "true" })

    expect(code).toBe(1)
    expect(output).toContain("no sending code")
    expect(requests).toEqual([])
  }, 30_000)

  it("refuses an option it does not know", async () => {
    expect((await run(["--send"])).code).toBe(1)
    expect((await run(["--dry-run", "--send"])).code).toBe(1)
    expect(requests).toEqual([])
  }, 30_000)

  it("counts, only reads, and prints nobody", async () => {
    const { code, output } = await run(["--dry-run"], {
      COMP_PRO_PLUS_EMAILS: "id-courtesy@private-person.net",
      BACKSTAGE_ADMIN_EMAILS: "id-boss@private-person.net",
    })

    expect(code).toBe(0)
    expect(output).toContain("Project: local")
    // `id-out` lands in the first group: without the column nobody can know.
    expect(output).toMatch(/never created anything\s+2\s+1\s+3\n/)
    expect(output).toMatch(/analysed and did not come back\s+0\s+1\s+1\n/)
    expect(count(output, "filed an objection")).toBe(1)
    expect(count(output, "got the activation reminder")).toBe(1)
    expect(count(output, "courtesy PRO+")).toBe(1)
    expect(count(output, "backstage admin")).toBe(1)
    expect(count(output, "last visit unknown")).toBe(1)
    expect(output).toMatch(/could NOT apply:[\s\S]*Opt-outs: .* does not exist/)

    expect(output).not.toContain("@")
    for (const row of tables.profiles.rows) expect(output).not.toContain(String(row.id))
    expect(output).not.toContain("test-service-key")
    expect(new Set(requests.map((one) => one.method))).toEqual(new Set(["GET"]))
  }, 30_000)

  it("applies the opt-out as soon as the column exists", async () => {
    hasOptOutColumn = true
    const { output } = await run(["--dry-run"])

    expect(count(output, "opted out")).toBe(1)
    expect(output).not.toContain("- Opt-outs:")
    expect(output).toContain("COMP_PRO_PLUS_EMAILS is not set")
  }, 30_000)

  it("reads past PostgREST's 1000-row page", async () => {
    tables.profiles.rows = Array.from({ length: 2300 }, (_, i) => profile(`bulk-${i}`))
    const { output } = await run(["--dry-run"])

    expect(output).toContain("Accounts read: 2300")
    expect(output).toMatch(/never created anything\s+2300\s+0\s+2300/)
  }, 30_000)

  it("does not repeat what a failed query says, which can quote a person", async () => {
    failing = "profiles"
    const { code, output } = await run(["--dry-run"])

    expect(code).toBe(1)
    expect(output).toContain("Could not read profiles (22P02).")
    expect(output).not.toContain("@")
  }, 30_000)
})
