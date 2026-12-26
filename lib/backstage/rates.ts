import { MIN_SAMPLE_FOR_RATE } from "@/lib/backstage/acquisition"

/** «45%», or null under the sample the contract asks for: then only the counts are shown. */
export function percentOf(count: number, of: number): string | null {
  return of >= MIN_SAMPLE_FOR_RATE ? `${Math.round((count / of) * 100)}%` : null
}
