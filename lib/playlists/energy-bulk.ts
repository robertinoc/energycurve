import { ENERGY_SCORE_RANGE } from "@/lib/product/strategy"

/**
 * Typing the energy of many tracks at once. Shared by the table and the server
 * action, so both read a value the same way.
 */

/** Null empties the track's own value and lets the app estimate again. */
export interface EnergyChange {
  trackId: string
  energy: number | null
}

/**
 * «7», «7.5» and «7,5» are values, blank is null, anything else is undefined.
 * One decimal, as the single track form keeps.
 */
export function parseEnergyInput(raw: string): number | null | undefined {
  const text = raw.trim().replace(",", ".")

  if (text === "") return null

  if (!/^\d+(\.\d+)?$/.test(text)) return undefined

  const value = Number(text)

  return value >= ENERGY_SCORE_RANGE.min && value <= ENERGY_SCORE_RANGE.max
    ? Math.round(value * 10) / 10
    : undefined
}

/**
 * All or nothing: one bad entry and there are no changes at all, only the ids
 * of what is wrong. Ids that aren't in the set count as wrong.
 */
export function readEnergyEntries(
  entries: unknown,
  trackIds: readonly string[]
): { ok: true; changes: EnergyChange[] } | { ok: false; invalid: string[] } {
  const known = new Set(trackIds)
  const changes: EnergyChange[] = []
  const invalid: string[] = []
  const seen = new Set<string>()

  if (!Array.isArray(entries) || entries.length === 0 || entries.length > trackIds.length) {
    return { ok: false, invalid }
  }

  for (const entry of entries) {
    const { trackId, value } = (entry ?? {}) as { trackId?: unknown; value?: unknown }
    const id = typeof trackId === "string" ? trackId : ""
    const energy = typeof value === "string" ? parseEnergyInput(value) : undefined

    if (!known.has(id) || seen.has(id) || energy === undefined) {
      invalid.push(id)
    } else {
      seen.add(id)
      changes.push({ trackId: id, energy })
    }
  }

  return invalid.length > 0 ? { ok: false, invalid } : { ok: true, changes }
}
