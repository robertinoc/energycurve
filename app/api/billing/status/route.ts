import { withAuth } from "@workos-inc/authkit-nextjs"
import { NextResponse } from "next/server"

import { logError } from "@/lib/observability/logger"
import { effectivePlan } from "@/lib/product/plans"
import { getProfileBilling } from "@/services/billing-service"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"

export const dynamic = "force-dynamic"

/**
 * Which plan the signed-in visitor is on, for the pricing page.
 *
 * `/pricing` is statically rendered for crawlers, so it asks this after
 * hydration instead of reading the session itself. Presentation only: the
 * checkout route enforces "one live subscription" on its own, against Stripe,
 * whatever this answered.
 *
 * Never an error to the page: no session, or a failed lookup, reads as "not
 * signed in", and the page falls back to the ordinary buttons — which the
 * server still guards.
 */
export async function GET() {
  try {
    const { user } = await withAuth()
    if (!user) {
      return NextResponse.json({ signedIn: false }, { headers: noStore })
    }

    const profile = await syncProfileFromWorkOSUser({ id: user.id, email: user.email })
    const billing = await getProfileBilling(profile.id)

    return NextResponse.json(
      { signedIn: true, plan: effectivePlan(billing.plan, billing.status) },
      { headers: noStore }
    )
  } catch (error) {
    logError("billing.status.failed", error)
    return NextResponse.json({ signedIn: false }, { headers: noStore })
  }
}

const noStore = { "cache-control": "private, no-store" }
