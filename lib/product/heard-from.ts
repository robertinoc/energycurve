/** The fixed list. Migration 0041 has the same one in its check constraint. */
export const HEARD_FROM_OPTIONS = [
  "google",
  "ai",
  "instagram",
  "youtube",
  "friend",
  "forum",
  "stagelink",
  "other",
] as const

export type HeardFrom = (typeof HEARD_FROM_OPTIONS)[number]

export function isHeardFrom(value: unknown): value is HeardFrom {
  return (HEARD_FROM_OPTIONS as readonly unknown[]).includes(value)
}

export const HEARD_FROM_LABELS: Record<HeardFrom, { en: string; es: string }> = {
  google: { en: "Google", es: "Google" },
  ai: { en: "ChatGPT or another AI", es: "ChatGPT u otra IA" },
  instagram: { en: "Instagram", es: "Instagram" },
  youtube: { en: "YouTube", es: "YouTube" },
  friend: { en: "A friend or another DJ", es: "Un amigo o DJ" },
  forum: { en: "A forum or Reddit", es: "Un foro o Reddit" },
  stagelink: { en: "StageLink", es: "StageLink" },
  other: { en: "Other", es: "Otro" },
}

export const HEARD_FROM_COPY = {
  question: { en: "How did you find EnergyCurve?", es: "¿Cómo nos conociste?" },
  optional: {
    en: "Optional. We keep the option you pick and the date.",
    es: "Opcional. Guardamos la opción que elijas y la fecha.",
  },
  skip: { en: "Skip", es: "Saltar" },
  thanks: { en: "Thanks, noted.", es: "Gracias, anotado." },
}

/**
 * Whether this account has never been asked. False when the row has no such
 * column, which is every account until migration 0041 is applied.
 */
export function neverAsked(profile: object): boolean {
  return (profile as Record<string, unknown>).heard_from_shown_at === null
}
