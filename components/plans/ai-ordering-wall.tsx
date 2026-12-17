import { SalesWall } from "@/components/plans/sales-wall"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { SALES_WALL_COPY } from "@/lib/content/sales-wall-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { PLAN_LIMITS } from "@/lib/product/plans"
import type { UpsellPlan } from "@/lib/product/sales-walls"
import { formatPeriodReset, nextPeriodStart } from "@/lib/product/usage"

/**
 * Wall 2 of step 3.1: this month's AI orderings are spent.
 *
 * Says what the next plan gives — never "PRO" to someone who already has it:
 * a FREE account is shown PRO's monthly allowance (from PLAN_LIMITS, so it
 * moves with the plan) and that PRO+ has none; a PRO account is shown PRO+.
 * And that nothing they did is lost: the fixes and the hand moves keep working.
 *
 * The PRO account's wall also says, in so many words, that the limit is monthly,
 * the day it resets, and that paying for PRO again adds nothing — a customer
 * read the earlier version as "pay again for three more" and did (12/2026).
 * Its only button is PRO+, and it is one click to the upgrade: the redirect
 * opens Stripe's confirmation of the change to the subscription they already
 * have (falling back to /pricing when it can't), so the button says "Upgrade",
 * not "See".
 */
export function AiOrderingWall({
  upgrade,
  locale,
  className,
  now = new Date(),
}: {
  upgrade: UpsellPlan
  locale: SiteLocale
  className?: string
  /** Injectable so the reset date can be tested. */
  now?: Date
}) {
  const proAllowance = PLAN_LIMITS.pro.aiOrderingsPerMonth
  const toPro = upgrade === "pro" && proAllowance !== null

  if (toPro) {
    return (
      <SalesWall
        wall="ai_ordering_limit"
        plan={upgrade}
        title={formatTemplate(SALES_WALL_COPY.aiMoreOnProTitle[locale], { limit: proAllowance })}
        body={SALES_WALL_COPY.aiMoreOnProBody[locale]}
        locale={locale}
        className={className}
      />
    )
  }

  // `upgrade === "pro_plus"` is only ever the answer for an account entitled to
  // PRO (lib/product/sales-walls.ts), so PRO's allowance is the one spent.
  const body =
    proAllowance !== null
      ? formatTemplate(SALES_WALL_COPY.aiProSpentBody[locale], {
          limit: proAllowance,
          date: formatPeriodReset(nextPeriodStart(now), locale),
        })
      : SALES_WALL_COPY.aiNoLimitBody[locale]

  return (
    <SalesWall
      wall="ai_ordering_limit"
      plan={upgrade}
      title={SALES_WALL_COPY.aiNoLimitTitle[locale]}
      body={body}
      ctaLabel={SALES_WALL_COPY.ctaProPlus[locale]}
      upgrade={upgrade}
      locale={locale}
      className={className}
    />
  )
}
