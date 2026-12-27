/** The years the backstage has a page for. Client-safe: the menu reads it. */

export const FIRST_SNAPSHOT_YEAR = 2026

/** 2027 is listed from the start; after it, each year on its own 1 January (UTC). */
export function snapshotYears(now: Date = new Date()): number[] {
  const last = Math.max(2027, now.getUTCFullYear())

  return Array.from({ length: last - FIRST_SNAPSHOT_YEAR + 1 }, (_, i) => FIRST_SNAPSHOT_YEAR + i)
}

/** "2026" → 2026; anything without a page → null. */
export function parseSnapshotYear(value: string, now: Date = new Date()): number | null {
  return snapshotYears(now).find((year) => String(year) === value) ?? null
}
