/**
 * The file a visitor dropped on the landing, on its way to the free tool.
 *
 * **Memory only, on purpose.** The tool promises that a playlist never leaves
 * the browser, and `localStorage` would keep a DJ's whole library on disk after
 * they only asked to look at a curve. A module variable survives the client-side
 * navigation from `/` to `/tools/energy-curve` (the two share a root layout in
 * each language) and nothing else: a reload drops it, and the tool then opens
 * empty, asking for the file as it always has.
 *
 * Nothing is parsed here. The tool owns reading, its errors and its events, so a
 * file it can't read gets the same message wherever it was dropped.
 */
let pending: File | null = null

export function handOffFile(file: File): void {
  pending = file
}

/** The waiting file, once. A second call returns null. */
export function takeHandedOffFile(): File | null {
  const file = pending
  pending = null

  return file
}

/**
 * Opens the tool on the example set: `/tools/energy-curve#example`.
 *
 * A fragment and not a query string, so there is no second URL for a crawler,
 * and a plain link works in a new tab and before the page has hydrated.
 */
export const EXAMPLE_HASH = "#example"
