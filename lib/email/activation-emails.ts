/**
 * The two activation emails: a welcome on signup, and one reminder a few days
 * later for somebody who still has no set in their account.
 *
 * Both sit behind `ACTIVATION_EMAILS_ENABLED`, which starts off. Absent counts as
 * off, and so does any value other than the exact string "true" — the same
 * convention as `AUTH_REQUIRE_EMAIL_VERIFICATION`. The flag exists because the
 * legal side is not settled: the published privacy policy only promises
 * "essential transactional emails", and a reminder to come back and use the
 * product can read as direct marketing. Settled on 17/12/2026: the privacy
 * policy now names both (the welcome under performance of a contract, the
 * reminder under legitimate interest, with the objection offered in the mail
 * itself), and RoPA T10 says the same. The flag stays off in code; turning it
 * on is Robertino's step in Vercel, after the policy change is live.
 *
 * Copy rules Robertino set when approving the texts (17/12/2026), pinned by
 * tests/activation-emails.test.ts: no em or en dashes anywhere (rewrite with a
 * comma, a colon or two sentences), and no opening "¿" in Spanish.
 *
 * Pure, like the other builders in this folder: takes a locale, returns
 * content. Nothing here reaches the network, so every claim the copy makes is
 * testable — and the flag check lives here too so the services and the cron
 * route ask one function instead of each reading the variable its own way.
 */

import { buildBrandedEmail } from "@/lib/email/build-email-html"
import type { SiteLocale } from "@/lib/content/site-copy"

/** True only for the exact value "true". Unset, empty or anything else is off. */
export function isActivationEmailsEnabled(): boolean {
  return process.env.ACTIVATION_EMAILS_ENABLED === "true"
}

/**
 * Days after signup before the reminder goes out.
 *
 * An assumption, not a measurement: there is no data yet on how long people take to
 * import their first set. Three days is long enough that it does not land on
 * top of the welcome, and short enough that the person still remembers signing
 * up.
 */
export const ACTIVATION_REMINDER_AFTER_DAYS = 3

/**
 * How many days past {@link ACTIVATION_REMINDER_AFTER_DAYS} an account stays
 * eligible.
 *
 * The cron runs once a day; a window of several days means a missed run, or a
 * day the cron secret was being rotated, does not lose anyone. It also bounds
 * the other direction: switching the flag on does not mail every dormant
 * account in the database — only those that signed up in the last week.
 */
export const ACTIVATION_REMINDER_WINDOW_DAYS = 4

/**
 * How long after the profile row is created a login still counts as the signup.
 *
 * Twenty-four hours, the same window `recordFirstTouch` uses and for the same
 * reason: with email verification on, the profile appears when the code is
 * entered, which can be the next morning. Past that, a login is a returning
 * user, and greeting them as new would be wrong — and would mail every existing
 * account the first time they log in after the flag goes on.
 */
export const WELCOME_WINDOW_HOURS = 24

export interface ActivationEmailContent {
  subject: string
  html: string
  text: string
}

/** Where both buttons land: the dashboard's import form. */
function importUrl(appUrl: string): string {
  return `${appUrl}/dashboard#import`
}

const WELCOME: Record<
  SiteLocale,
  {
    subject: string
    preview: string
    heading: string
    paragraphs: string[]
    button: string
    footnote: string
  }
> = {
  en: {
    subject: "Welcome to EnergyCurve",
    preview: "Next step: bring in your first set.",
    heading: "You're in. Next: your first set.",
    paragraphs: [
      "Thanks for signing up. EnergyCurve reads a DJ set and shows you how its energy actually moves: a curve, a score out of ten, and the specific tracks that break it.",
      "The next step is to import your first set. Drop a Rekordbox or Traktor export, a folder of audio files, or paste a tracklist: whatever you have to hand. You don't need your whole library: one set is enough.",
      "Your audio never leaves your machine. Files are read in your browser, and only the track data reaches us: artist, title, BPM, key and the like.",
      "Once it's in, run the analysis and you'll see the shape of the set.",
    ],
    button: "Import your first set",
    footnote:
      "You're getting this because you just created an EnergyCurve account. Questions: just reply to this email.",
  },
  es: {
    subject: "Te damos la bienvenida a EnergyCurve",
    preview: "Siguiente paso: importá tu primer set.",
    heading: "Listo. Lo que sigue: tu primer set.",
    paragraphs: [
      "Gracias por registrarte. EnergyCurve lee un set y te muestra cómo se mueve de verdad su energía: una curva, un puntaje sobre diez y los temas concretos que la rompen.",
      "El siguiente paso es importar tu primer set. Soltá un export de Rekordbox o Traktor, una carpeta de archivos de audio, o pegá un tracklist: lo que tengas a mano. No hace falta tu librería entera: con un set alcanza.",
      "Tu audio nunca sale de tu máquina. Los archivos se leen en tu navegador, y a nosotros sólo nos llegan los datos de cada tema: artista, título, BPM, tonalidad y similares.",
      "Cuando esté adentro, corré el análisis y vas a ver qué forma tiene el set.",
    ],
    button: "Importar mi primer set",
    footnote:
      "Recibís esto porque acabás de crear una cuenta en EnergyCurve. Dudas? Respondé este mail.",
  },
}

const REMINDER: typeof WELCOME = {
  en: {
    subject: "One set is all it takes",
    preview: "Bring in one set and see its curve.",
    heading: "One set is all it takes",
    paragraphs: [
      "You created an EnergyCurve account a few days ago, but there's no set in it yet.",
      "One is enough: a Rekordbox or Traktor export, a folder of audio files, or a pasted tracklist. You get the energy curve, a score out of ten, and the tracks that break it.",
      "If you'd rather see it working first, the dashboard has an example set you can open without importing anything.",
    ],
    button: "Import a set",
    footnote:
      "This is the only reminder we send. If you'd rather not get emails like this one, reply and tell us.",
  },
  es: {
    subject: "Con un set alcanza",
    preview: "Importá un set y mirá su curva.",
    heading: "Con un set alcanza",
    paragraphs: [
      "Hace unos días creaste tu cuenta en EnergyCurve, pero todavía no hay ningún set en ella.",
      "Con uno alcanza: un export de Rekordbox o Traktor, una carpeta de archivos de audio o un tracklist pegado. Te devuelve la curva de energía, un puntaje sobre diez y los temas que la rompen.",
      "Si preferís verlo funcionando primero, en el dashboard hay un set de ejemplo que podés abrir sin importar nada.",
    ],
    button: "Importar un set",
    footnote:
      "Es el único recordatorio que mandamos. Si preferís no recibir mails como este, respondé y avisanos.",
  },
}

function build(
  strings: (typeof WELCOME)[SiteLocale],
  appUrl: string
): ActivationEmailContent {
  const { html, text } = buildBrandedEmail({
    preview: strings.preview,
    heading: strings.heading,
    paragraphs: strings.paragraphs,
    button: { label: strings.button, url: importUrl(appUrl) },
    footnote: strings.footnote,
  })

  return { subject: strings.subject, html, text }
}

/** The welcome. Defaults to English, matching what someone who never chose sees. */
export function buildWelcomeEmail(options: {
  appUrl: string
  locale?: SiteLocale
}): ActivationEmailContent {
  return build(WELCOME[options.locale ?? "en"], options.appUrl)
}

/** The single reminder for an account with no set in it. */
export function buildActivationReminderEmail(options: {
  appUrl: string
  locale?: SiteLocale
}): ActivationEmailContent {
  return build(REMINDER[options.locale ?? "en"], options.appUrl)
}

/** Exposed for the PR and the tests: the exact copy, per locale. */
export const ACTIVATION_EMAIL_COPY = { welcome: WELCOME, reminder: REMINDER } as const
