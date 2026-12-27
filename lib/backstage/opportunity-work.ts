/**
 * What is already being done about each opportunity, so the board never offers
 * as new something with work behind it.
 *
 * Kept by hand, next to the docs it comes from. `source` is where the fact
 * lives, and `tests/backstage-opportunities.test.ts` fails when the row or the
 * task is gone or finished: that is the moment to update this file.
 */
import type { OpportunityId } from "@/lib/backstage/opportunities"

export type WorkState = "waiting" | "running" | "planned" | "shipped"

export interface OpportunityWork {
  state: WorkState
  /** One line. */
  text: string
  /** Shipped only: accounts created from here on are the ones that can tell. */
  since?: string
  source:
    /** A row of docs/pendientes-robertino.md. */
    | { pendientes: number }
    /** A task of docs/roadmap-2027/roadmap.html, by its exact name. */
    | { roadmap: string }
    /** Something the app already does. */
    | { file: string }
    | { pr: number }
}

export const WORK_LABELS: Record<WorkState, string> = {
  waiting: "Waiting on you",
  running: "Running",
  planned: "Planned",
  shipped: "Done",
}

export const OPPORTUNITY_WORK: Partial<Record<OpportunityId, OpportunityWork>> = {
  "payment-failing": {
    state: "running",
    text: "The app and an email already tell them",
    source: { file: "services/payment-failed-email-service.ts" },
  },
  "paid-and-stopped": {
    state: "planned",
    text: "Win-back flow, Q3 2027",
    source: { roadmap: "Flujo para recuperar a los que cancelaron" },
  },
  "dormant-power-users": {
    state: "waiting",
    text: "Win-back email written, not sent",
    source: { pendientes: 62 },
  },
  "early-drop": {
    state: "waiting",
    text: "Win-back email written, not sent",
    source: { pendientes: 62 },
  },
  "activation-trend": {
    state: "running",
    text: "Welcome and reminder emails, since 17 Dec",
    source: { pendientes: 43 },
  },
  "checkout-unpaid": {
    state: "planned",
    text: "Measure the sales walls, February",
    source: { roadmap: "Medir los tres muros de venta: vistas, clics, checkout" },
  },
  "stuck-at-wall": {
    state: "planned",
    text: "Pricing session, January",
    source: { roadmap: "Sesión de pricing con la foto de fin de año" },
  },
  "channel-contrast": {
    state: "planned",
    text: "Attribution by channel, February",
    source: { roadmap: "Atribución por canal en el backstage" },
  },
  "slow-time-to-value": {
    state: "shipped",
    text: "The first import opens the analysis, since 26 Dec",
    since: "2026-12-26T18:38:16Z",
    source: { pr: 387 },
  },
  "unknown-origin": {
    state: "shipped",
    text: "New accounts are asked, since 26 Dec",
    since: "2026-12-26T20:39:52Z",
    source: { pr: 393 },
  },
}
