import "server-only"

import type { TargetAnchors } from "@/lib/engine/reorder"
import { can } from "@/lib/product/capabilities"
import type { Plan, PlanStatus } from "@/lib/product/plans"
import { parseCurveShape, type CurveShape } from "@/lib/product/strategy"
import { getCurveTemplate } from "@/services/curve-template-service"

/**
 * The curve the DJ asked for, after gating: a saved template (PRO+), a named
 * shape (PRO), or neither (the curve derived from genre and context).
 *
 * One source for the analysis (`services/analysis-service.ts`) and the AI
 * ordering (`app/api/playlists/[id]/smart-order/route.ts`), so the order the
 * AI makes aims at the same curve the screen scores it against. Until
 * 18/12/2026 the AI route worked this out on its own and got it wrong three
 * ways: no template, an ungated shape, and the AI itself told neither
 * (docs/proposals/ia-forma-y-plantilla.md, pendientes row 58).
 *
 * Choosing a shape or saving a template is free and stays on the record;
 * scoring against them is what the plan pays for. So a FREE set with a stored
 * shape gets the derived curve here, exactly as its analysis does.
 */
export interface DjTarget {
  targetShape: CurveShape | null
  targetAnchors: TargetAnchors | null
}

export async function resolveDjTarget(
  profileId: string,
  playlist: { target_shape: string | null; target_template_id: string | null },
  billing: { plan: Plan; status: PlanStatus | null }
): Promise<DjTarget> {
  const targetShape = can(billing.plan, billing.status, "named_curve_shapes")
    ? parseCurveShape(playlist.target_shape)
    : null

  // A saved template is the DJ's own shape, so it outranks a built-in name.
  // Scoped to the owner: an id alone can't reach someone else's template.
  const template =
    playlist.target_template_id &&
    can(billing.plan, billing.status, "custom_curve_templates")
      ? await getCurveTemplate(profileId, playlist.target_template_id)
      : null

  return { targetShape, targetAnchors: template?.anchors ?? null }
}
