import "server-only"

import { logWarn } from "@/lib/observability/logger"
import { goesStraightToAnalysis } from "@/lib/playlists/first-analysis"
import { getSupabaseAdminClient } from "@/lib/supabase/server"

/**
 * The two counts behind `goesStraightToAnalysis`, scoped to the profile. Never
 * throws: the set is already saved, and a read that fails must not turn a
 * successful import into an error.
 */
export async function shouldAnalyzeImport(
  profileId: string,
  playlist: {
    id: string
    trackCount: number
    genre: string | null
    context: string | null
  }
): Promise<boolean> {
  try {
    const supabase = getSupabaseAdminClient()
    const [analyses, imports] = await Promise.all([
      supabase
        .from("analyses")
        .select("id", { count: "exact", head: true })
        .eq("user_id", profileId),
      supabase
        .from("playlists")
        .select("id", { count: "exact", head: true })
        .eq("user_id", profileId)
        .neq("id", playlist.id)
        .not("import_source", "is", null),
    ])

    if (analyses.error || imports.error) {
      throw analyses.error ?? imports.error
    }

    return goesStraightToAnalysis({
      ...playlist,
      analyses: analyses.count,
      earlierImports: imports.count,
    })
  } catch (error) {
    logWarn("playlist.first_analysis_check_failed", {
      profileId,
      reason: String((error as { message?: unknown })?.message ?? error),
    })

    return false
  }
}
