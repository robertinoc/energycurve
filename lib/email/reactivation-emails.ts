/**
 * The two reactivation emails: one for an account that never created anything,
 * one for somebody who analysed a set and did not come back.
 *
 * **Nothing sends them.** There is no service, no route and no cron behind this
 * file: only the texts, the flag, and `scripts/reactivation-emails.mjs`, which
 * counts who would get each one. That is a decision and not a missing piece.
 * The published privacy policy promises "at most one reminder", RoPA T10 says a
 * second email of this kind needs a real opt-out first, and neither has changed.
 * What has to exist before the sending code is written:
 * `docs/proposals/mail-reactivacion.md`.
 *
 * The copy follows the rules Robertino set for the activation emails (no em or
 * en dashes, no opening "¿") and claims only what holds for a FREE account. It
 * does not mention plans or prices. Pinned by tests/reactivation-emails.test.ts.
 */

import { buildBrandedEmail } from "@/lib/email/build-email-html"
import type { ActivationEmailContent } from "@/lib/email/activation-emails"
import type { ReactivationGroup } from "@/lib/email/reactivation-audience"
import type { SiteLocale } from "@/lib/content/site-copy"

/** True only for the exact value "true", like `ACTIVATION_EMAILS_ENABLED`. */
export function isReactivationEmailsEnabled(): boolean {
  return process.env.REACTIVATION_EMAILS_ENABLED === "true"
}

interface ReactivationStrings {
  subject: string
  preview: string
  heading: string
  paragraphs: string[]
  button: string
  /** Path the button opens, on the app's own domain. */
  path: string
  footnote: string
}

/**
 * How to stop, in words that are true today. A reply reaches us and is handled
 * by hand; an objection filed from Account is stored in `privacy_requests`, and
 * `reactivation-audience.ts` leaves that account out. When a one-click opt-out
 * exists, this is the sentence that changes.
 */
const FOOTNOTE: Record<SiteLocale, string> = {
  en: "You're getting this because you have an EnergyCurve account. If you'd rather not get emails like this one, reply and tell us, or object from your Account page, under \"Other requests about your data\".",
  es: "Recibís esto porque tenés una cuenta en EnergyCurve. Si preferís no recibir mails como este, respondé y avisanos, o registrá tu oposición desde Cuenta, en «Otros pedidos sobre tus datos».",
}

export const REACTIVATION_EMAIL_COPY: Record<
  ReactivationGroup,
  Record<SiteLocale, ReactivationStrings>
> = {
  never_created: {
    en: {
      subject: "See the curve of one of your sets",
      preview: "One export or a pasted tracklist is enough.",
      heading: "Start with one set",
      paragraphs: [
        "You signed up for EnergyCurve a while ago, and there's no set in your account.",
        "If you have one to hand, bring it in: a Rekordbox or Traktor export, a folder of audio files, or a pasted tracklist. You get its energy curve, a score out of ten, and the tracks that break it.",
        "No set ready? The dashboard has an example you can open without importing anything.",
        "Your audio stays on your machine. Files are read in your browser, and only the track data reaches us: artist, title, BPM, key and the like.",
      ],
      button: "Import a set",
      path: "/dashboard#import",
      footnote: FOOTNOTE.en,
    },
    es: {
      subject: "Mirá la curva de uno de tus sets",
      preview: "Con un export o un tracklist pegado alcanza.",
      heading: "Empezá con un set",
      paragraphs: [
        "Hace un tiempo te registraste en EnergyCurve, y en tu cuenta no hay ningún set.",
        "Si tenés uno a mano, importalo: un export de Rekordbox o Traktor, una carpeta de archivos de audio o un tracklist pegado. Te devuelve la curva de energía, un puntaje sobre diez y los temas que la rompen.",
        "No tenés un set listo? En el dashboard hay uno de ejemplo que podés abrir sin importar nada.",
        "Tu audio se queda en tu máquina. Los archivos se leen en tu navegador, y a nosotros sólo nos llegan los datos de cada tema: artista, título, BPM, tonalidad y similares.",
      ],
      button: "Importar un set",
      path: "/dashboard#import",
      footnote: FOOTNOTE.es,
    },
  },
  analysed_and_left: {
    en: {
      subject: "Your set is still in EnergyCurve",
      preview: "With its analysis, in case you want to keep working on it.",
      heading: "Your set is still here",
      paragraphs: [
        "A while ago you analysed a set in EnergyCurve. The set and its analysis are still in your account.",
        "If the analysis suggested fixes, you can go through them one by one: each says which track is the problem and why, and you apply it or leave the set as it is. When the order works for you, export it to Rekordbox, Traktor or M3U8.",
        "If something didn't work or didn't make sense, reply to this email and tell us what it was.",
      ],
      button: "Open my playlists",
      path: "/dashboard/playlists",
      footnote: FOOTNOTE.en,
    },
    es: {
      subject: "Tu set sigue en EnergyCurve",
      preview: "Con su análisis, por si querés seguir trabajándolo.",
      heading: "Tu set sigue acá",
      paragraphs: [
        "Hace un tiempo analizaste un set en EnergyCurve. El set y su análisis siguen en tu cuenta.",
        "Si el análisis te sugirió arreglos, podés verlos uno por uno: cada uno dice qué tema es el problema y por qué, y vos lo aplicás o dejás el set como está. Cuando el orden te cierre, exportalo a Rekordbox, Traktor o M3U8.",
        "Si algo no funcionó o no se entendió, respondé este mail y contanos qué fue.",
      ],
      button: "Abrir mis playlists",
      path: "/dashboard/playlists",
      footnote: FOOTNOTE.es,
    },
  },
}

export function buildReactivationEmail(options: {
  group: ReactivationGroup
  appUrl: string
  locale?: SiteLocale
}): ActivationEmailContent {
  const strings = REACTIVATION_EMAIL_COPY[options.group][options.locale ?? "en"]
  const { html, text } = buildBrandedEmail({
    preview: strings.preview,
    heading: strings.heading,
    paragraphs: strings.paragraphs,
    button: { label: strings.button, url: `${options.appUrl}${strings.path}` },
    footnote: strings.footnote,
  })

  return { subject: strings.subject, html, text }
}
