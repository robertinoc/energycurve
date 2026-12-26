import { isPayingCategory, type PlanCategory } from "@/lib/backstage/plan-category"
import { HEARD_FROM_OPTIONS, type HeardFrom } from "@/lib/product/heard-from"

/**
 * «What they told us» (migration 0041). Only what people answered: it is never
 * filled in from the automatic origin, nor the other way round.
 */

export interface HeardFromRow {
  id: string
  heard_from: string | null
  heard_from_shown_at: string | null
  heard_from_answered_at: string | null
}

export interface HeardFromCount {
  saw: number
  answered: number
}

/** `paying` is a cut across the other two, not a third part of the total. */
export type HeardFromGroup = "fresh" | "existing" | "paying"

export interface HeardFromSummary {
  /** When the question was first shown to anyone, cohort or not: what splits new from existing. */
  since: string | null
  groups: Record<HeardFromGroup, HeardFromCount>
  byAnswer: Array<{ answer: HeardFrom } & Record<HeardFromGroup, number>>
}

export function summarizeHeardFrom(
  users: Array<{ id: string; createdAt: string; plan: PlanCategory }>,
  rows: HeardFromRow[]
): HeardFromSummary {
  const byId = new Map(users.map((user) => [user.id, user]))
  const seen = rows.filter((row) => row.heard_from_shown_at && byId.has(row.id))
  const since = rows.flatMap((row) => row.heard_from_shown_at ?? []).sort()[0] ?? null
  const groups: HeardFromSummary["groups"] = {
    fresh: { saw: 0, answered: 0 },
    existing: { saw: 0, answered: 0 },
    paying: { saw: 0, answered: 0 },
  }
  const byAnswer = HEARD_FROM_OPTIONS.map((answer) => ({ answer, fresh: 0, existing: 0, paying: 0 }))

  for (const row of seen) {
    const user = byId.get(row.id)!
    const mine: HeardFromGroup[] = [
      Date.parse(user.createdAt) >= Date.parse(since!) ? "fresh" : "existing",
      ...(isPayingCategory(user.plan) ? (["paying"] as const) : []),
    ]
    const choice = byAnswer.find((entry) => entry.answer === row.heard_from)

    for (const group of mine) {
      groups[group].saw += 1

      if (choice) {
        groups[group].answered += 1
        choice[group] += 1
      }
    }
  }

  return { since, groups, byAnswer }
}
