/**
 * What the operator hid from the line above the cards, kept in a cookie so the
 * server renders it hidden from the start. Keys are built from ids, never from
 * emails. Hidden means off that line only: the panels still say it.
 */

export const HIDDEN_NOTICES_COOKIE = "ec_backstage_hidden"

/** How long a real risk stays hidden: it comes back the next day. */
export const SNOOZE_MS = 24 * 60 * 60 * 1000

/** A browser drops a cookie over 4 KB whole; the oldest entries go first. */
export const MAX_HIDDEN = 40

/** `[key, until]`: epoch ms, or 0 for «until the problem changes». */
export type HiddenEntry = [key: string, until: number]

export function parseHidden(value: string | undefined): HiddenEntry[] {
  if (!value) return []

  try {
    const parsed: unknown = JSON.parse(decodeURIComponent(value))

    return Array.isArray(parsed)
      ? parsed.filter(
          (entry): entry is HiddenEntry =>
            Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number"
        )
      : []
  } catch {
    return []
  }
}

export const serializeHidden = (entries: HiddenEntry[]) =>
  encodeURIComponent(JSON.stringify(entries.slice(-MAX_HIDDEN)))

export const isHidden = (key: string, entries: HiddenEntry[], now: number) =>
  entries.some(([hidden, until]) => hidden === key && (until === 0 || until > now))

export function hide(
  entries: HiddenEntry[],
  keys: string[],
  snooze: boolean,
  now: number
): HiddenEntry[] {
  return [
    ...entries.filter(([key]) => !keys.includes(key)),
    ...keys.map((key): HiddenEntry => [key, snooze ? now + SNOOZE_MS : 0]),
  ]
}

/**
 * Drops what expired and what is no longer a problem. `unread` names the key
 * prefixes whose source couldn't be read: not seeing a problem then says nothing
 * about it, so what was hidden stays hidden.
 */
export function prune(
  entries: HiddenEntry[],
  currentKeys: string[],
  unread: string[],
  now: number
): HiddenEntry[] {
  return entries.filter(
    ([key, until]) =>
      (until === 0 || until > now) &&
      (currentKeys.includes(key) || unread.some((prefix) => key.startsWith(prefix)))
  )
}
