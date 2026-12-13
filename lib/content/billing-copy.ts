import type { SiteLocale } from "@/lib/content/site-copy"

type Copy = Record<SiteLocale, string>

/**
 * What the pricing page says to someone who already pays.
 *
 * Its own module rather than more keys in `site-copy.ts`'s pricing block: those
 * tables are where parallel branches collide (AGENTS.md, «Parallel PRs»).
 *
 * The reason it exists: on 12/2026 a PRO customer bought PRO a second time from
 * this page, believing it added AI orderings. Someone signed in now sees which
 * plan they are on, cannot buy it again, and is sent to the billing portal —
 * which changes the existing subscription — to move to another one.
 */
export const BILLING_COPY = {
  currentPlanBadge: { en: "Your current plan", es: "Tu plan actual" } satisfies Copy,
  currentPlanNote: {
    en: "You already have this plan. Buying it again wouldn't add anything — it would only charge you twice.",
    es: "Ya tenés este plan. Comprarlo otra vez no suma nada: solo te cobraríamos dos veces.",
  } satisfies Copy,
  /** A paid customer looking at the other paid plan: a change, not a purchase. */
  changePlanCta: { en: "Change plan", es: "Cambiar de plan" } satisfies Copy,
  changePlanNote: {
    en: "Changes your current subscription — you won't end up paying for two.",
    es: "Cambia tu suscripción actual: no vas a terminar pagando dos.",
  } satisfies Copy,
  openingPortal: {
    en: "Opening your billing portal…",
    es: "Abriendo tu portal de facturación…",
  } satisfies Copy,
  /** The server refused: the page was stale and they already have it. */
  alreadySubscribedError: {
    en: "You already have this plan, so there's nothing to buy.",
    es: "Ya tenés este plan, así que no hay nada que comprar.",
  } satisfies Copy,
  portalError: {
    en: "Couldn't open your billing portal. Try again in a moment, or write to us and we'll change your plan for you.",
    es: "No se pudo abrir tu portal de facturación. Probá de nuevo en un momento, o escribinos y te cambiamos el plan nosotros.",
  } satisfies Copy,
} as const
