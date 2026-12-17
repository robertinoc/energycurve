import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createFakeSupabase, type FakeSupabase } from "./helpers/supabase-fake"

/**
 * The admin mail for a smart-ordering outage that retrying won't fix.
 *
 * Driven against the real latch (`consume_rate_limit` through the Supabase
 * fake, which keeps the SQL's semantics) and the real mail builder, so what is
 * asserted is what would leave. Only the send itself is mocked: no mail goes
 * anywhere.
 */

let fake: FakeSupabase
type Mail = { to: string; subject: string; text: string; html: string }
const sendTransactionalEmail = vi.fn<(mail: Mail) => Promise<boolean>>(async () => true)
const isEmailDeliveryConfigured = vi.fn(() => true)
const afterTasks: Array<() => unknown> = []
const after = vi.fn((task: () => unknown) => {
  afterTasks.push(task)
})
const logInfo = vi.fn()
const logWarn = vi.fn()
const logError = vi.fn()

vi.mock("server-only", () => ({}))
vi.mock("next/server", () => ({ after: (task: () => unknown) => after(task) }))
vi.mock("@/lib/supabase/server", () => ({ getSupabaseAdminClient: () => fake }))
vi.mock("@/lib/observability/logger", () => ({ logInfo, logWarn, logError }))
vi.mock("@/lib/email/send-email", () => ({
  isEmailDeliveryConfigured: () => isEmailDeliveryConfigured(),
  sendTransactionalEmail: (mail: { to: string; subject: string; text: string; html: string }) =>
    sendTransactionalEmail(mail),
}))
vi.mock("@/lib/backstage/config", () => ({
  getBackstageAdminEmails: () => ["admin@example.com"],
}))

const {
  alertOnStructuralFallback,
  buildSmartOrderAlertEmail,
  sendSmartOrderAlert,
  smartOrderAlertKey,
  SMART_ORDER_ALERT_WINDOW_MS,
} = await import("@/services/smart-order-alert-service")
const { STRUCTURAL_REASONS } = await import("@/lib/backstage/smart-order-health")
const { RATE_LIMIT_BUCKET_RETENTION_DAYS } = await import("@/services/retention-service")

const RETRYABLE = [
  "rate_limited",
  "bad_request",
  "upstream_down",
  "timeout",
  "invalid_answer",
  "truncated",
  "refusal",
  "error",
] as const

// 16/12/2026 10:30 UTC, and the same day's last minute.
const MORNING = new Date("2026-12-16T10:30:00.000Z")
const NIGHT = new Date("2026-12-16T23:59:00.000Z")
const NEXT_DAY = new Date("2026-12-17T00:01:00.000Z")

beforeEach(() => {
  fake = createFakeSupabase()
  vi.clearAllMocks()
  afterTasks.length = 0
  vi.stubEnv("VERCEL_ENV", "production")
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("fires for every reason retrying won't fix", () => {
  it.each(STRUCTURAL_REASONS)("%s", async (reason) => {
    expect(await sendSmartOrderAlert(reason, MORNING)).toBe("sent")

    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1)
    const mail = sendTransactionalEmail.mock.calls[0][0]
    expect(mail.to).toBe("admin@example.com")
    expect(mail.subject).toContain("[EnergyCurve · production]")
    expect(mail.text).toContain(`Reason: ${reason}.`)
    expect(mail.text).toContain("2026-12-16 10:30 UTC")
    expect(mail.text).toContain("https://energycurve.app/backstage")
    expect(mail.text).toContain("docs/security/alerting.md")
  })

  it("covers exactly the four reasons the backstage panel calls an outage", () => {
    // The same list drives the panel's "down" state and this mail, so the two
    // can't disagree about what an outage is.
    expect([...STRUCTURAL_REASONS].sort()).toEqual(
      ["model_unavailable", "not_authorized", "not_configured", "unfunded"]
    )
  })
})

describe("stays quiet for reasons that clear on their own", () => {
  it.each(RETRYABLE)("%s", async (reason) => {
    expect(await sendSmartOrderAlert(reason, MORNING)).toBe("not_structural")
    alertOnStructuralFallback(reason)

    expect(after).not.toHaveBeenCalled()
    expect(sendTransactionalEmail).not.toHaveBeenCalled()
    // Not even the latch is touched.
    expect(fake.tables.rate_limit_buckets ?? []).toHaveLength(0)
  })

  it("and for an order the AI made", async () => {
    expect(await sendSmartOrderAlert(null, MORNING)).toBe("not_structural")
    alertOnStructuralFallback(null)
    alertOnStructuralFallback(undefined)

    expect(after).not.toHaveBeenCalled()
    expect(sendTransactionalEmail).not.toHaveBeenCalled()
  })
})

describe("at most one per day per reason", () => {
  it("sends the first of the day and nothing after it, however many fail", async () => {
    const outcomes = []
    for (let i = 0; i < 5; i += 1) {
      outcomes.push(await sendSmartOrderAlert("unfunded", MORNING))
    }
    outcomes.push(await sendSmartOrderAlert("unfunded", NIGHT))

    expect(outcomes).toEqual([
      "sent",
      "not_claimed",
      "not_claimed",
      "not_claimed",
      "not_claimed",
      "not_claimed",
    ])
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1)
  })

  it("holds across instances: the latch is in the database, not in memory", async () => {
    await sendSmartOrderAlert("unfunded", MORNING)

    // A second serverless instance: a fresh copy of every module, sharing only
    // the database.
    vi.resetModules()
    const second = await import("@/services/smart-order-alert-service")

    expect(await second.sendSmartOrderAlert("unfunded", NIGHT)).toBe("not_claimed")
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1)
    expect(fake.tables.rate_limit_buckets).toEqual([
      expect.objectContaining({ key: smartOrderAlertKey("production", "unfunded"), count: 1 }),
    ])
  })

  it("sends again the next UTC day", async () => {
    await sendSmartOrderAlert("unfunded", NIGHT)
    expect(await sendSmartOrderAlert("unfunded", NEXT_DAY)).toBe("sent")
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(2)
  })

  it("keeps each reason's day separate", async () => {
    for (const reason of STRUCTURAL_REASONS) {
      expect(await sendSmartOrderAlert(reason, MORNING)).toBe("sent")
    }
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(STRUCTURAL_REASONS.length)
  })

  it("keeps each environment's day separate", async () => {
    await sendSmartOrderAlert("not_configured", MORNING)
    vi.stubEnv("VERCEL_ENV", "preview")

    expect(await sendSmartOrderAlert("not_configured", MORNING)).toBe("sent")
    expect(sendTransactionalEmail.mock.calls[1][0].subject).toContain("[EnergyCurve · preview]")
  })

  it("sends nothing when the latch can't be read (fails closed)", async () => {
    // Failing open would mean a mail per ordering for as long as the database
    // is flaky — the flood the latch exists to stop.
    fake.failNext("rate_limit_buckets", "connection refused")

    expect(await sendSmartOrderAlert("unfunded", MORNING)).toBe("not_claimed")
    expect(sendTransactionalEmail).not.toHaveBeenCalled()
  })

  it("survives the retention sweep: buckets live at least as long as the window", () => {
    // The sweep deletes buckets older than this. A sweep shorter than the
    // alert window would free today's slot and allow a second mail.
    expect(RATE_LIMIT_BUCKET_RETENTION_DAYS * 24 * 60 * 60 * 1000).toBeGreaterThanOrEqual(
      SMART_ORDER_ALERT_WINDOW_MS
    )
  })
})

describe("the count", () => {
  it("counts this reason's fallbacks in the last 24 hours, and nothing else", async () => {
    fake = createFakeSupabase({
      smart_order_runs: [
        { id: "1", source: "fallback", reason: "unfunded", created_at: "2026-12-16T10:29:00.000Z" },
        { id: "2", source: "fallback", reason: "unfunded", created_at: "2026-12-15T20:00:00.000Z" },
        // Outside the 24 h.
        { id: "3", source: "fallback", reason: "unfunded", created_at: "2026-12-14T20:00:00.000Z" },
        // Another reason, and an AI-made order.
        { id: "4", source: "fallback", reason: "timeout", created_at: "2026-12-16T10:00:00.000Z" },
        { id: "5", source: "claude", reason: null, created_at: "2026-12-16T10:10:00.000Z" },
      ],
    })

    await sendSmartOrderAlert("unfunded", MORNING)

    expect(sendTransactionalEmail.mock.calls[0][0].text).toContain(
      "2 smart orderings fell back for this reason in the last 24 hours"
    )
  })

  it("says it couldn't count rather than inventing a number", async () => {
    fake.failNext("smart_order_runs", "boom")

    expect(await sendSmartOrderAlert("unfunded", MORNING)).toBe("sent")
    expect(sendTransactionalEmail.mock.calls[0][0].text).toContain("couldn't be read")
  })
})

describe("no personal data in what leaves", () => {
  it("builds the mail from the reason, the environment, the time and a count only", () => {
    const mail = buildSmartOrderAlertEmail({
      reason: "unfunded",
      environment: "production",
      at: MORNING,
      count: 3,
    })
    const bytes = JSON.stringify(mail)

    // No address of any kind: the recipient is the envelope's business.
    expect(bytes).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/)
    // No uuid (profile, playlist, track, order ids are all uuids).
    expect(bytes).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
    expect(Object.keys(mail).sort()).toEqual(["html", "subject", "text"])
  })

  it("logs counts and the reason, never the admin list", async () => {
    await sendSmartOrderAlert("unfunded", MORNING)

    expect(logInfo).toHaveBeenCalledWith("smart_order.alert_sent", {
      reason: "unfunded",
      environment: "production",
      count: 0,
      recipients: 1,
      delivered: 1,
    })
    expect(JSON.stringify([logInfo.mock.calls, logWarn.mock.calls])).not.toContain("@")
  })
})

describe("never in the DJ's way", () => {
  it("returns at once and leaves the work for after the response", async () => {
    expect(alertOnStructuralFallback("unfunded")).toBeUndefined()

    // Nothing ran yet: the task waits for the response to finish.
    expect(after).toHaveBeenCalledTimes(1)
    expect(sendTransactionalEmail).not.toHaveBeenCalled()

    await afterTasks[0]()
    expect(sendTransactionalEmail).toHaveBeenCalledTimes(1)
  })

  it("swallows a failure inside the task and logs it", async () => {
    sendTransactionalEmail.mockRejectedValueOnce(new Error("resend down"))

    alertOnStructuralFallback("not_authorized")
    await expect(afterTasks[0]()).resolves.toBeUndefined()

    expect(logError).toHaveBeenCalledWith("smart_order.alert_failed", expect.any(Error), {
      reason: "not_authorized",
    })
  })

  it("still runs, detached, where after() isn't available", async () => {
    after.mockImplementationOnce(() => {
      throw new Error("`after` was called outside a request scope")
    })

    expect(() => alertOnStructuralFallback("model_unavailable")).not.toThrow()
    await vi.waitFor(() => expect(sendTransactionalEmail).toHaveBeenCalledTimes(1))
  })

  it("doesn't spend the day's slot where mail can't be sent", async () => {
    isEmailDeliveryConfigured.mockReturnValueOnce(false)
    expect(await sendSmartOrderAlert("unfunded", MORNING)).toBe("email_not_configured")
    expect(fake.tables.rate_limit_buckets ?? []).toHaveLength(0)

    expect(await sendSmartOrderAlert("unfunded", MORNING)).toBe("sent")
  })

  it("never alerts from a local run, where every ordering is not_configured", async () => {
    vi.stubEnv("VERCEL_ENV", "")

    expect(await sendSmartOrderAlert("not_configured", MORNING)).toBe("not_deployed")
    expect(sendTransactionalEmail).not.toHaveBeenCalled()
  })
})
