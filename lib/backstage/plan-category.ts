import {
  effectivePlan,
  isComplimentaryProPlus,
  type Plan,
  type PlanStatus,
} from "@/lib/product/plans"

/**
 * The plan the backstage reports for an account, which is not always the plan
 * the account may use.
 *
 * `courtesy` is an address in `COMP_PRO_PLUS_EMAILS`: the app gives it PRO+
 * without a subscription, so it is neither a paying PRO+ nor a FREE account.
 * Counted under either, one of the two numbers is wrong.
 *
 * It wins over whatever Stripe left on the profile, because that is how the app
 * resolves it (`getProfileBilling` asks the list first). A listed address that
 * also has a live subscription is therefore `courtesy` here too.
 *
 * Reporting only: nothing here gates a feature. The list is personal data, so
 * callers pass it in on the server and hand on only the resulting category.
 */
export const PLAN_CATEGORIES = ["free", "pro", "pro_plus", "courtesy"] as const

export type PlanCategory = (typeof PLAN_CATEGORIES)[number]

export const PLAN_CATEGORY_LABELS: Record<PlanCategory, string> = {
  free: "Free",
  pro: "PRO",
  pro_plus: "PRO+",
  courtesy: "Courtesy",
}

export interface PlanCategoryInput {
  email: string | null
  plan: string
  planStatus: string | null
}

/** What Stripe left on the profile, entitlement applied, courtesy ignored. */
export function subscribedPlan(input: Omit<PlanCategoryInput, "email">): Plan {
  const base: Plan = input.plan === "pro" || input.plan === "pro_plus" ? input.plan : "free"

  return effectivePlan(base, (input.planStatus as PlanStatus | null) ?? null)
}

export function planCategory(
  input: PlanCategoryInput,
  courtesyList: string | undefined
): PlanCategory {
  return isComplimentaryProPlus(input.email, courtesyList)
    ? "courtesy"
    : subscribedPlan(input)
}

/** On a plan someone pays for. Courtesy is not. */
export function isPayingCategory(category: PlanCategory): boolean {
  return category === "pro" || category === "pro_plus"
}
