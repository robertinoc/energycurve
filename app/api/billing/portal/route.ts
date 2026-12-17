import { withAuth } from "@workos-inc/authkit-nextjs"
import { NextResponse } from "next/server"

import { getBillingConfig } from "@/lib/billing/config"
import { createPlanChangePortalSession } from "@/lib/billing/plan-change-portal"
import { logError } from "@/lib/observability/logger"
import { isPlan, type BillingInterval } from "@/lib/product/plans"
import { consumeRateLimit } from "@/services/rate-limit-service"
import { getProfileBilling } from "@/services/billing-service"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"

export const dynamic = "force-dynamic"

/**
 * Opens Stripe's hosted billing portal so a subscriber can change plan, update
 * their card, or cancel — without us building any of it, and without card data
 * ever touching our servers.
 *
 * Shipping this alongside checkout is deliberate: taking money with no
 * self-serve way to stop paying is the kind of thing that generates chargebacks
 * and, in several jurisdictions, isn't legal.
 *
 * An optional body `{ plan, interval? }` asks for a **plan change**: the portal
 * then opens straight on Stripe's confirmation of that change to the existing
 * subscription (lib/billing/plan-change-portal.ts) instead of on its home page.
 * Like checkout, the client names a plan and never a price. Without a body —
 * "Manage subscription" — nothing changes.
 */
export async function POST(request: Request) {
  const config = getBillingConfig()
  if (!config) {
    return NextResponse.json(
      { error: "Billing is not configured." },
      { status: 503 }
    )
  }

  const { user } = await withAuth()
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 })
  }

  const rate = await consumeRateLimit({
    key: `billing-portal:${user.id}`,
    limit: 10,
    windowMs: 60_000,
  })
  if (!rate.allowed) {
    return NextResponse.json({ error: "Slow down." }, { status: 429 })
  }

  try {
    const profile = await syncProfileFromWorkOSUser({
      id: user.id,
      email: user.email,
    })
    const billing = await getProfileBilling(profile.id)

    if (!billing.stripeCustomerId) {
      // Never subscribed, so there's nothing to manage.
      return NextResponse.json(
        { error: "No billing account yet." },
        { status: 404 }
      )
    }

    const origin = new URL(request.url).origin
    const change = await requestedPlanChange(request)

    if (change) {
      const session = await createPlanChangePortalSession({
        stripe: config.stripe,
        customerId: billing.stripeCustomerId,
        prices: config.prices,
        configurationId: config.portalConfigurationId,
        returnUrl: `${origin}/dashboard`,
        toPlan: change.plan,
        interval: change.interval,
      })

      return NextResponse.json({ url: session.url, flow: session.flow })
    }

    const session = await config.stripe.billingPortal.sessions.create({
      customer: billing.stripeCustomerId,
      return_url: `${origin}/dashboard`,
      // Pin EnergyCurve's own portal configuration. Omitting this makes Stripe
      // fall back to the account default, which this account shares with
      // StageLink — see the note on `portalConfigurationId` in
      // lib/billing/config.ts for what that breaks in both directions.
      ...(config.portalConfigurationId
        ? { configuration: config.portalConfigurationId }
        : {}),
    })

    return NextResponse.json({ url: session.url })
  } catch (error) {
    logError("billing.portal.failed", error)
    return NextResponse.json(
      { error: "Unable to open the billing portal." },
      { status: 502 }
    )
  }
}

/**
 * The plan change a request asks for, or null for the plain portal. Lenient on
 * purpose: "Manage subscription" posts no body at all, and a body that doesn't
 * name a paid plan is read as that, not as an error.
 */
async function requestedPlanChange(
  request: Request
): Promise<{ plan: "pro" | "pro_plus"; interval?: BillingInterval } | null> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return null
  }

  if (!body || typeof body !== "object") {
    return null
  }

  const { plan, interval } = body as { plan?: unknown; interval?: unknown }
  if (!isPlan(plan) || plan === "free") {
    return null
  }

  return {
    plan,
    interval: interval === "monthly" || interval === "yearly" ? interval : undefined,
  }
}
