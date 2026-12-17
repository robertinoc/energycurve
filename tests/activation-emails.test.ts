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

  /**
   * Robertino's two style rules when he approved the texts (17/12/2026). Checked
   * on every string of the copy — subject, preview, heading, paragraphs, button,
   * footnote — and on the rendered HTML and plain text, so the shared footer
   * and the template are held to the same rule as the words written here.
   */
  describe("follow the approved style", () => {
    const strings = (["welcome", "reminder"] as const).flatMap((kind) =>
      (["en", "es"] as const).flatMap((locale) => {
        const copy = ACTIVATION_EMAIL_COPY[kind][locale]

        return [
          copy.subject,
          copy.preview,
          copy.heading,
          ...copy.paragraphs,
          copy.button,
          copy.footnote,
        ].map((text) => ({ where: `${kind}.${locale}`, text }))
      })
    )

    it("covers all four emails, so the checks below are not vacuous", () => {
      expect(new Set(strings.map((s) => s.where)).size).toBe(4)
    })

    it.each(strings)("no em or en dash in $where: $text", ({ text }) => {
      expect(text).not.toMatch(/[—–]/)
    })

    it.each(strings)("no opening question mark in $where: $text", ({ text }) => {
      expect(text).not.toContain("¿")
    })

    it("nor in what is actually sent: the rendered HTML and text, footer included", () => {
      for (const email of all) {
        // The template carries an explanatory HTML comment with a dash in it:
        // it is in the bytes but no reader sees it, and the rule is about
        // what the reader sees.
        const visibleHtml = email.html.replace(/<!--[\s\S]*?-->/g, "")

        for (const body of [email.subject, visibleHtml, email.text]) {
          expect(body).not.toMatch(/[—–¿]/)
        }
      }
    })

    it("keeps the approved wording around the rewritten sentences", () => {
      expect(ACTIVATION_EMAIL_COPY.welcome.es.footnote).toContain(
        "Dudas? Respondé este mail."
      )
      expect(ACTIVATION_EMAIL_COPY.welcome.en.paragraphs.join(" ")).toContain(
        "only the track data reaches us: artist, title, BPM, key and the like."
      )
    })
  })

  it("promise nothing about the audio that the privacy policy does not", () => {
    // The policy: audio is analysed in the browser and never uploaded. The
    // welcome repeats that, so it has to stay that claim and not a bigger one.
    expect(ACTIVATION_EMAIL_COPY.welcome.en.paragraphs.join(" ")).toMatch(
      /audio never leaves your machine/i
    )
  })
})
