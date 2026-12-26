"use client"

import { useState } from "react"

import { buildReturnToHref } from "@/lib/auth/return-to"
import { BILLING_COPY } from "@/lib/content/billing-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { cn } from "@/lib/utils"

type PaidPlan = "pro" | "pro_plus"
type KnownPlan = "free" | PaidPlan

function isPaidPlan(value: unknown): value is PaidPlan {
  return value === "pro" || value === "pro_plus"
}

/**
 * Opens the billing portal on the change to `plan` — Stripe's confirmation of
 * that change to the existing subscription — and resolves to its URL, or null
 * when it can't.
 */
async function planChangeUrl(
  plan: PaidPlan,
  interval: "monthly" | "yearly"
): Promise<string | null> {
  try {
    const response = await fetch("/api/billing/portal", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ plan, interval }),
    })
    const data: unknown = await response.json()
    const url = data && typeof data === "object" && "url" in data ? data.url : null
    return response.ok && typeof url === "string" ? url : null
  } catch {
    return null
  }
}

/**
 * Starts a Stripe Checkout session for a plan.
 *
 * A POST rather than a link because the session is minted per click and expires,
 * and because the price id is resolved **server-side** from the environment — the
 * client sends `plan` + `interval` and never says what anything costs. That's the
 * invariant that keeps a tampered request from buying PRO+ at the PRO price.
 *
 * `/pricing` is a public page, so most people clicking this aren't signed in yet.
 * A 401 is therefore the expected path, not an error: it sends them to sign up and
 * back here, rather than showing a failure for something they did right.
 *
 * Someone who already pays never buys a second subscription from here (the
 * 12/2026 incident: PRO bought twice). On their own plan the button is replaced
 * by "your current plan"; on the other paid plan it opens the billing portal
 * straight on Stripe's confirmation of the change to the existing subscription
 * (the interval picked on the page included). The server enforces the same rule
 * (409 from /api/billing/checkout), and a stale page that meets it is handled
 * the same way.
 */
export function CheckoutButton({
  plan,
  interval,
  label,
  startingLabel,
  errorLabel,
  emphasis,
  currentPlan = null,
  locale,
  onPress,
}: {
  /** API-side plan key, which is not the same as the copy's plan id. */
  plan: PaidPlan
  interval: "monthly" | "yearly"
  label: string
  startingLabel: string
  errorLabel: string
  emphasis: boolean
  /** The signed-in visitor's plan, or null when not signed in / not known yet. */
  currentPlan?: KnownPlan | null
  locale: SiteLocale
  /** The press itself, before anything is asked of the server. */
  onPress?: () => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Starts from what the page knows; a 409 from the server corrects it.
  const [heldPlan, setHeldPlan] = useState<KnownPlan | null>(currentPlan)
  const [lastProp, setLastProp] = useState(currentPlan)
  if (lastProp !== currentPlan) {
    setLastProp(currentPlan)
    setHeldPlan(currentPlan)
  }

  const isCurrent = heldPlan === plan
  const isChange = isPaidPlan(heldPlan) && heldPlan !== plan

  async function openPortal() {
    const url = await planChangeUrl(plan, interval)
    if (url) {
      window.location.href = url
      return
    }
    setError(BILLING_COPY.portalError[locale])
    setPending(false)
  }

  async function start() {
    onPress?.()
    setPending(true)
    setError(null)

    if (isChange) {
      await openPortal()
      return
    }

    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan, interval }),
      })

      if (response.status === 401) {
        window.location.href = buildReturnToHref("/signup", "/pricing")
        return
      }

      const data: unknown = await response.json()

      if (response.status === 409 && data && typeof data === "object") {
        const code = "code" in data ? data.code : null
        const held = "currentPlan" in data ? data.currentPlan : null
        if (isPaidPlan(held)) {
          setHeldPlan(held)
        }
        if (code === "change_plan_in_portal") {
          await openPortal()
          return
        }
        setError(BILLING_COPY.alreadySubscribedError[locale])
        setPending(false)
        return
      }

      const url =
        data && typeof data === "object" && "url" in data ? data.url : null

      if (!response.ok || typeof url !== "string") {
        setError(errorLabel)
        setPending(false)
        return
      }

      // `pending` stays set: the navigation ends this component, and re-enabling
      // first invites a second click that mints a second session.
      window.location.href = url
    } catch {
      setError(errorLabel)
      setPending(false)
    }
  }

  if (isCurrent) {
    // Not a disabled button: there is nothing to press, and a greyed-out
    // "Buy" reads as "temporarily unavailable".
    return (
      <div className="mt-6 flex flex-col gap-2" data-current-plan={plan}>
        <span className="rounded-full border border-[#5EE9B5]/40 bg-[#5EE9B5]/10 px-6 py-3 text-center text-sm font-semibold text-[#9FF3D2]">
          {BILLING_COPY.currentPlanBadge[locale]}
        </span>
        <span className="text-center text-xs leading-5 text-white/56">
          {BILLING_COPY.currentPlanNote[locale]}
        </span>
        {error ? (
          <span role="alert" className="text-center text-xs text-ec-error">
            {error}
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <div className="mt-6 flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={start}
        className={cn(
          "rounded-full px-6 py-3 text-center text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-70",
          emphasis
            ? "ec-gradient-bg text-white shadow-[0_8px_24px_rgba(120,60,220,0.35)] hover:opacity-95"
            : "border border-white/20 text-white/82 hover:border-white/40 hover:text-white"
        )}
      >
        {pending
          ? isChange
            ? BILLING_COPY.openingPortal[locale]
            : startingLabel
          : isChange
            ? BILLING_COPY.changePlanCta[locale]
            : label}
      </button>
      {isChange ? (
        <span className="text-center text-xs leading-5 text-white/56">
          {BILLING_COPY.changePlanNote[locale]}
        </span>
      ) : null}
      {error ? (
        <span role="alert" className="text-center text-xs text-ec-error">
          {error}
        </span>
      ) : null}
    </div>
  )
}
