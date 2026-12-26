/**
 * Whether an import lands straight on the analysis.
 *
 * Only the first import of an account that never analysed: in the backstage on
 * 26/12/2026, 102 of 361 accounts had imported a set and never run one. From
 * the second import on, the DJ knows where the button is.
 */

/** Same number as `MIN_ANALYZABLE_TRACKS` in services/analysis-service.ts. */
const MIN_TRACKS_TO_ANALYZE = 2

export interface FirstAnalysisInput {
  trackCount: number
  genre: string | null
  context: string | null
  /** Analyses the account has on record. Null = the read failed. */
  analyses: number | null
  /** Other sets that came from an import. Null = the read failed. */
  earlierImports: number | null
}

export function goesStraightToAnalysis({
  trackCount,
  genre,
  context,
  analyses,
  earlierImports,
}: FirstAnalysisInput): boolean {
  // A failed read is not a zero: the import then ends as it always has.
  return (
    analyses === 0 &&
    earlierImports === 0 &&
    trackCount >= MIN_TRACKS_TO_ANALYZE &&
    Boolean(genre) &&
    Boolean(context)
  )
}

/** Where the import leaves the DJ. `imported=1` is what says it once. */
export function afterImportHref(playlistId: string, analyze: boolean): string {
  return `/dashboard/playlists/${playlistId}${analyze ? "/analysis" : ""}?imported=1`
}
