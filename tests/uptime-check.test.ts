import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it, vi } from "vitest"

import {
  HEALTH_URL,
  RECHECK_DELAY_MS,
  REMINDER_EVERY,
  TIMEOUT_MS,
  checkHealth,
  failureStreak,
  run,
  shouldAlert,
} from "../scripts/uptime-check.mjs"

/**
 * The downtime monitor, without a network. Nothing here reaches production,
 * GitHub or Resend: `fetchImpl` answers for the three of them.
 */

const ADMINS = "Uno@example.com, dos@example.com"
const KEY = "re_not-a-real-key"

const ENV = {
  GITHUB_REPOSITORY: "robertinoc/energycurve",
  GITHUB_RUN_ID: "42",
  GITHUB_TOKEN: "not-a-real-token",
  RESEND_API_KEY: KEY,
  RESEND_FROM_EMAIL: "EnergyCurve <hola@example.com>",
  BACKSTAGE_ADMIN_EMAILS: ADMINS,
}

type Mail = { to: string[]; subject: string; text: string; from: string }

function world(options: {
  health: Array<() => Response>
  previous?: Array<string | null> | "unavailable"
  resend?: () => Response
}) {
  const mails: Mail[] = []
  const logs: string[] = []
  const urls: string[] = []
  const health = [...options.health]
  const sleep = vi.fn(async () => {})

  const fetchImpl = async (url: string, init?: RequestInit) => {
    urls.push(url)
    if (url === HEALTH_URL) return health.shift()!()
    if (url.startsWith("https://api.github.com/")) {
      return options.previous === "unavailable"
        ? new Response("no", { status: 502 })
        : Response.json({
            workflow_runs: (options.previous ?? []).map((conclusion) => ({ conclusion })),
          })
    }
    if (url === "https://api.resend.com/emails") {
      const answer = options.resend?.() ?? Response.json({ id: "x" })
      if (answer.ok) mails.push(JSON.parse(String(init?.body)))
      return answer
    }
    throw new Error(`unexpected request: ${url}`)
  }

  return {
    mails,
    logs,
    urls,
    sleep,
    go: (argv: string[] = [], env: Record<string, string | undefined> = ENV) =>
      run({
        argv,
        env,
        fetchImpl,
        sleep,
        now: () => new Date("2026-12-26T13:20:14Z"),
        log: (line) => logs.push(line),
      }),
  }
}

const up = () => Response.json({ status: "ok", database: "ok" })
const down = () => Response.json({ status: "degraded", database: "unreachable" }, { status: 503 })
const refused = () => {
  throw new TypeError("fetch failed")
}

describe("two failures in a row, and only then", () => {
  it("says nothing when the first check passes", async () => {
    const w = world({ health: [up] })

    expect(await w.go()).toBe(0)
    expect(w.urls).toEqual([HEALTH_URL])
    expect(w.sleep).not.toHaveBeenCalled()
  })

  it("forgives one failure, after waiting", async () => {
    const w = world({ health: [down, up] })

    expect(await w.go()).toBe(0)
    expect(w.sleep).toHaveBeenCalledExactlyOnceWith(RECHECK_DELAY_MS)
    expect(w.mails).toEqual([])
  })

  it("mails every admin and goes red on the second", async () => {
    const w = world({ health: [refused, down], previous: ["success", "failure"] })

    expect(await w.go()).toBe(1)
    expect(w.mails.map((mail) => mail.to)).toEqual([["uno@example.com"], ["dos@example.com"]])
    expect(w.mails[0].subject).toBe("EnergyCurve no responde")
    expect(w.mails[0].text).toContain("Primer intento: no se pudo conectar.")
    expect(w.mails[0].text).toContain("Segundo intento: HTTP 503, base de datos: unreachable.")
    expect(w.mails[0].text).toContain("2026-12-26 13:20 UTC")
    expect(w.mails[0].text).toContain("/actions/runs/42")
  })
})

describe("what counts as a failure", () => {
  it("a timeout, with room for the slowest answer seen in production", async () => {
    expect(TIMEOUT_MS).toBeGreaterThan(4_000)

    const check = await checkHealth({
      fetchImpl: async () => {
        throw new DOMException("too slow", "TimeoutError")
      },
    })
    expect(check).toEqual({ ok: false, reason: "sin respuesta en 30 s" })
  })

  it("a platform error page that is not JSON", async () => {
    const check = await checkHealth({
      fetchImpl: async () => new Response("<html>", { status: 500 }),
    })
    expect(check).toEqual({ ok: false, reason: "HTTP 500" })
  })

  it("never repeats free text from the response", async () => {
    const check = await checkHealth({
      fetchImpl: async () => Response.json({ database: "::set-output name=x::y" }, { status: 503 }),
    })
    expect(check.reason).toBe("HTTP 503")
  })
})

describe("one outage is not ninety-six mails a day", () => {
  it("counts the unbroken failures before this run", () => {
    expect(failureStreak(["failure", "failure", "success", "failure"])).toBe(2)
    expect(failureStreak(["success", "failure"])).toBe(0)
    expect(failureStreak([])).toBe(0)
  })

  it("mails at the start, at the next run, and then every reminder", () => {
    const mailed = Array.from({ length: 2 * REMINDER_EVERY + 1 }, (_, n) => n).filter(shouldAlert)
    expect(mailed).toEqual([0, 1, REMINDER_EVERY, 2 * REMINDER_EVERY])
  })

  it("stays quiet, and red, in between", async () => {
    const w = world({ health: [down, down], previous: ["failure", "failure", "success"] })

    expect(await w.go()).toBe(1)
    expect(w.mails).toEqual([])
    expect(w.logs.join("\n")).toContain("ya avisada (2 chequeos")
  })

  it("mails anyway when GitHub does not give the history", async () => {
    const w = world({ health: [down, down], previous: "unavailable" })

    expect(await w.go()).toBe(1)
    expect(w.mails).toHaveLength(2)
  })

  it("reads scheduled runs only, so a failed test mail is not an outage", async () => {
    const w = world({ health: [down, down] })
    await w.go()

    const history = new URL(w.urls.find((url) => url.includes("api.github.com"))!)
    expect(history.searchParams.get("event")).toBe("schedule")
    expect(history.pathname).toContain("/workflows/uptime.yml/")
  })
})

describe("the logs are public", () => {
  it("prints no address and no key, not even when the mail fails", async () => {
    const w = world({
      health: [down, down],
      resend: () => Response.json({ message: `${ADMINS} ${KEY} rejected` }, { status: 422 }),
    })

    expect(await w.go()).toBe(1)
    const printed = w.logs.join("\n")
    expect(printed).toContain("Resend contestó HTTP 422")
    expect(printed).not.toMatch(/@example\.com/i)
    expect(printed).not.toContain(KEY)
  })

  it("names the missing secrets and still goes red without them", async () => {
    const w = world({ health: [down, down] })

    expect(await w.go([], { ...ENV, RESEND_API_KEY: "", BACKSTAGE_ADMIN_EMAILS: undefined })).toBe(1)
    expect(w.logs.join("\n")).toContain("RESEND_API_KEY, BACKSTAGE_ADMIN_EMAILS")
    expect(w.mails).toEqual([])
  })
})

describe("the test mail", () => {
  it("is marked as a test and does not touch production", async () => {
    const w = world({ health: [] })

    expect(await w.go(["--test-alert"])).toBe(0)
    expect(w.urls).not.toContain(HEALTH_URL)
    expect(w.mails[0].subject).toMatch(/^\[PRUEBA\]/)
    expect(w.mails[0].text).toContain("No pasa nada en producción")
  })

  it("goes red when it could not be sent", async () => {
    const w = world({ health: [], resend: () => new Response("", { status: 401 }) })
    expect(await w.go(["--test-alert"])).toBe(1)
  })
})

describe("the workflow", () => {
  const workflow = readFileSync(join(process.cwd(), ".github/workflows/uptime.yml"), "utf8")

  it("has time for both checks and the mail", () => {
    const minutes = Number(workflow.match(/timeout-minutes:\s*(\d+)/)?.[1])
    expect(minutes * 60_000).toBeGreaterThan(2 * TIMEOUT_MS + RECHECK_DELAY_MS + 3 * TIMEOUT_MS)
  })

  it("runs on a schedule and by hand, never from a pull request", () => {
    expect(workflow).toMatch(/^ {2}schedule:/m)
    expect(workflow).toMatch(/^ {2}workflow_dispatch:/m)
    expect(workflow).not.toMatch(/^ {2}(pull_request|push):/m)
  })

  it("installs nothing", () => {
    expect(workflow).not.toMatch(/npm (ci|install|i)\b|npx/)
  })
})
