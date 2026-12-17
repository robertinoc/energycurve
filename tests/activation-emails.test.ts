import { afterEach, describe, expect, it, vi } from "vitest"

import {
  ACTIVATION_EMAIL_COPY,
  ACTIVATION_REMINDER_AFTER_DAYS,
  buildActivationReminderEmail,
  buildWelcomeEmail,
  isActivationEmailsEnabled,
} from "@/lib/email/activation-emails"

/**
 * The content of the two activation emails, and the flag that keeps them dark.
 * The sending side — that nothing goes out with the flag off, and nothing goes
 * out twice — is `tests/activation-email-service.test.ts`.
 */

const APP = "https://energycurve.app"

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("the flag", () => {
  it("is off when the variable is absent", () => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", undefined)
    expect(isActivationEmailsEnabled()).toBe(false)
  })

  it.each(["", "false", "1", "TRUE", "yes", " true"])(
    "is off for %j — only the exact string \"true\" turns it on",
    (value) => {
      vi.stubEnv("ACTIVATION_EMAILS_ENABLED", value)
      expect(isActivationEmailsEnabled()).toBe(false)
    }
  )

  it("is on for \"true\"", () => {
    vi.stubEnv("ACTIVATION_EMAILS_ENABLED", "true")
    expect(isActivationEmailsEnabled()).toBe(true)
  })
})

describe("the welcome", () => {
  it("names the next step — importing the first set — and links straight to it", () => {
    const email = buildWelcomeEmail({ appUrl: APP })

    expect(email.text).toMatch(/import your first set/i)
    expect(email.html).toContain(`${APP}/dashboard#import`)
    expect(email.text).toContain(`${APP}/dashboard#import`)
  })

  it("defaults to English, which is what a null preferred_locale resolves to", () => {
    expect(buildWelcomeEmail({ appUrl: APP }).subject).toBe(
      ACTIVATION_EMAIL_COPY.welcome.en.subject
    )
  })

  it("is written in Spanish for es, and names the same next step", () => {
    const email = buildWelcomeEmail({ appUrl: APP, locale: "es" })

    expect(email.subject).toBe(ACTIVATION_EMAIL_COPY.welcome.es.subject)
    expect(email.text).toMatch(/importar tu primer set/i)
    expect(email.html).toContain(`${APP}/dashboard#import`)
  })
})

describe("the reminder", () => {
  it("links to the import form and says it is the only one", () => {
    const en = buildActivationReminderEmail({ appUrl: APP })
    const es = buildActivationReminderEmail({ appUrl: APP, locale: "es" })

    expect(en.html).toContain(`${APP}/dashboard#import`)
    expect(en.text).toMatch(/only reminder/i)
    expect(es.text).toMatch(/único recordatorio/i)
  })

  it("offers a way to say no in every message, in both languages", () => {
    // Whatever the final legal reading, a nudge to come back is the kind of
    // email that has to carry its own way out. Pinned so a copy edit cannot
    // drop it quietly.
    expect(ACTIVATION_EMAIL_COPY.reminder.en.footnote).toMatch(/rather not/i)
    expect(ACTIVATION_EMAIL_COPY.reminder.es.footnote).toMatch(/preferís no/i)
  })

  it("waits a few days, not hours, after signup", () => {
    expect(ACTIVATION_REMINDER_AFTER_DAYS).toBeGreaterThanOrEqual(2)
  })
})

describe("both emails", () => {
  const all = [
    buildWelcomeEmail({ appUrl: APP }),
    buildWelcomeEmail({ appUrl: APP, locale: "es" }),
    buildActivationReminderEmail({ appUrl: APP }),
    buildActivationReminderEmail({ appUrl: APP, locale: "es" }),
  ]

  it("carry the StageLink LLC footer, like every transactional email", () => {
    for (const email of all) {
      expect(email.html).toContain("StageLink LLC")
      expect(email.text).toContain("StageLink LLC")
    }
  })

  it("use the product's Spanish: voseo, «temas», and never «tracks»", () => {
    for (const copy of [ACTIVATION_EMAIL_COPY.welcome.es, ACTIVATION_EMAIL_COPY.reminder.es]) {
      const text = [copy.subject, copy.heading, ...copy.paragraphs, copy.footnote].join(" ")

      expect(text).not.toMatch(/\btracks?\b/i)
      expect(text).not.toMatch(/\b(puedes|tienes|quieres|importa tu)\b/i)
    }

    expect(ACTIVATION_EMAIL_COPY.welcome.es.paragraphs.join(" ")).toMatch(/temas/)
    expect(ACTIVATION_EMAIL_COPY.welcome.es.paragraphs.join(" ")).toMatch(/librería/)
  })

  it("promise nothing about the audio that the privacy policy does not", () => {
    // The policy: audio is analysed in the browser and never uploaded. The
    // welcome repeats that, so it has to stay that claim and not a bigger one.
    expect(ACTIVATION_EMAIL_COPY.welcome.en.paragraphs.join(" ")).toMatch(
      /audio never leaves your machine/i
    )
  })
})
