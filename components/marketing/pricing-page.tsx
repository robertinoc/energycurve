"use client"

import Link from "next/link"
import { Check, ChevronDown, Clock, Minus } from "lucide-react"

import { CheckoutButton } from "@/components/marketing/checkout-button"
import { LandingNavbar } from "@/components/marketing/landing-navbar"
import { buildPublicNav } from "@/components/marketing/public-nav"
import { useScrolled } from "@/components/marketing/use-scrolled"
import { useSectionViews } from "@/components/marketing/use-section-views"
import {
  getSiteCopy,
  type ResolvedPlanCell,
  type SiteLocale,
} from "@/lib/content/site-copy"
import { useEffect, useState } from "react"

import { useSiteLocale } from "@/components/marketing/use-site-locale"
import { capturePublicSiteEvent, planKey } from "@/lib/analytics/public-site-events"
import { localizedPath } from "@/lib/content/locale-routing"
import { cn } from "@/lib/utils"

/** Copy-side plan id → the key `/api/billing/checkout` expects. */
const CHECKOUT_PLAN: Record<string, "pro" | "pro_plus"> = {
  pro: "pro",
  proPlus: "pro_plus",
}

type BillingInterval = "monthly" | "yearly"

interface CellLabels {
  soon: string
  included: string
  notIncluded: string
}

function PlanCellValue({
  cell,
  labels,
}: {
  cell: ResolvedPlanCell
  labels: CellLabels
}) {
  // Icons carry a text label for screen readers — a bare check in a table
  // cell reads as nothing at all.
  if (cell.kind === "yes") {
    return (
      <>
        <Check aria-hidden className="mx-auto size-4 text-[#5EE9B5]" />
        <span className="sr-only">{labels.included}</span>
      </>
    )
  }

  if (cell.kind === "no") {
    return (
      <>
        <Minus aria-hidden className="mx-auto size-4 text-white/22" />
        <span className="sr-only">{labels.notIncluded}</span>
      </>
    )
  }

  if (cell.kind === "soon") {
    return (
      <span className="inline-flex rounded-full border border-[#F5A524]/34 bg-[#F5A524]/12 px-2 py-0.5 text-[0.68rem] font-medium uppercase tracking-[0.12em] text-[#F5C15E]">
        {labels.soon}
      </span>
    )
  }

  return <span className="text-white/78">{cell.text}</span>
}

/**
 * The signed-in visitor's plan, asked after hydration so the page itself stays
 * static for crawlers. Null while unknown or when not signed in — the ordinary
 * buttons then show, and the checkout route still refuses a duplicate.
 */
function useCurrentPlan(): "free" | "pro" | "pro_plus" | null {
  const [plan, setPlan] = useState<"free" | "pro" | "pro_plus" | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch("/api/billing/status", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== "object") return
        const value = "plan" in data ? data.plan : null
        if (value === "free" || value === "pro" || value === "pro_plus") {
          setPlan(value)
        }
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  return plan
}

export function PricingPage({ locale }: { locale: SiteLocale }) {
  // The locale arrives from the route (/pricing vs /es/pricing) rather than from
  // localStorage after hydration, so the HTML a crawler receives is already in
  // the right language. See lib/content/locale-routing.ts.
  const changeLocale = useSiteLocale("/pricing", locale)

  const [interval, setInterval] = useState<BillingInterval>("monthly")
  const currentPlan = useCurrentPlan()

  const scrolled = useScrolled()
  useSectionViews("pricing", locale)

  const site = getSiteCopy(locale)
  const copy = site.pricing
  // What isn't built is not a feature of any plan, so it isn't in the table that
  // says what each plan has. Read off the cells, not off a second list.
  const isComing = (row: (typeof copy.rows)[number]) =>
    [row.free, row.pro, row.proPlus].some((cell) => cell.kind === "soon")
  const available = copy.rows.filter((row) => !isComing(row))
  const coming = copy.rows.filter(isComing)
  const reportPlanClick = (id: string) =>
    capturePublicSiteEvent("plan_click", {
      locale,
      page: "pricing",
      plan: planKey(id),
      interval,
    })
  const cellLabels = {
    soon: copy.soonBadge,
    included: copy.included,
    notIncluded: copy.notIncluded,
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#08050F] text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(circle_at_50%_0%,rgba(162,77,224,0.26),transparent_40%),radial-gradient(circle_at_78%_18%,rgba(34,211,238,0.09),transparent_28%)]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 pb-16 pt-28 lg:pt-32">
        {/* The landing's own bar. The page used to have a logo and a language
            switch: someone arriving from a search had no way to the tools. */}
        <LandingNavbar
          entries={buildPublicNav(site, { onLanding: false })}
          activeSection={null}
          scrolled={scrolled}
          locale={locale}
          onLocaleChange={changeLocale}
          ctaLabel={site.nav.cta}
          loginLabel={site.ui.login}
          homeHref={localizedPath("/", locale)}
        />

        <header className="max-w-3xl">
          <p className="text-[0.72rem] uppercase tracking-[0.24em] text-white/34">
            {copy.eyebrow}
          </p>
          <h1 className="mt-3 font-heading text-3xl font-semibold leading-tight sm:text-4xl">
            {copy.title}
          </h1>
          <p className="mt-4 text-base leading-7 text-white/68">{copy.subtitle}</p>
        </header>

        {/* Plan cards */}
        {/* Interval switch. Present because checkout needs an interval, and the
            headline price follows it — a toggle that changes nothing visible
            leaves people unsure what they are about to be charged. */}
        <div
          role="group"
          aria-label={`${copy.intervalMonthly} / ${copy.intervalYearly}`}
          className="flex w-fit items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1"
        >
          {(["monthly", "yearly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={interval === option}
              onClick={() => {
                // Pressing the one already on changes nothing, so it isn't one.
                if (option !== interval) {
                  capturePublicSiteEvent("billing_interval_change", { locale, interval: option })
                }
                setInterval(option)
              }}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-medium transition",
                interval === option
                  ? "bg-white/12 text-white"
                  : "text-white/58 hover:text-white/82"
              )}
            >
              {option === "monthly" ? copy.intervalMonthly : copy.intervalYearly}
              {option === "yearly" ? (
                <span className="ml-2 text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-[#7DF0C4]">
                  {copy.intervalYearlyNote}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        <div data-section="plans" className="grid gap-4 pt-3 lg:grid-cols-3">
          {copy.plans.map((plan) => (
            <section
              key={plan.id}
              className={cn(
                "relative flex flex-col rounded-3xl border p-6",
                plan.recommended
                  ? "border-[#A24DE0]/50 bg-[linear-gradient(165deg,rgba(162,77,224,0.18),rgba(20,16,31,0.92))] shadow-[0_18px_44px_rgba(120,60,220,0.22)] lg:-mt-3 lg:mb-3"
                  : "border-white/10 bg-[#14101F]/80"
              )}
            >
              {plan.recommended ? (
                <span className="ec-gradient-bg absolute -top-3 left-6 rounded-full px-3 py-1 text-[0.64rem] font-semibold uppercase tracking-[0.14em] text-white shadow-[0_6px_18px_rgba(120,60,220,0.4)]">
                  {copy.recommendedBadge}
                </span>
              ) : null}

              <div className="flex items-center justify-between gap-3">
                <h2 className="font-heading text-xl font-semibold">{plan.name}</h2>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[0.66rem] font-medium uppercase tracking-[0.12em]",
                    plan.live
                      ? "border border-[#5EE9B5]/34 bg-[#5EE9B5]/12 text-[#7DF0C4]"
                      : "border border-[#F5A524]/34 bg-[#F5A524]/12 text-[#F5C15E]"
                  )}
                >
                  {plan.live ? copy.liveBadge : copy.soonBadge}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap items-baseline gap-x-2">
                <span className="font-heading text-4xl font-semibold tracking-tight">
                  {interval === "yearly" && plan.annual ? plan.annual : plan.price}
                </span>
                {plan.annual && interval === "monthly" ? (
                  <span className="text-sm text-white/60">{copy.perMonth}</span>
                ) : null}
                {/* Marks the paid plans; the footnote below the table explains
                    that the charge reads "StageLink LLC". */}
                {plan.annual ? (
                  <a
                    href="#billing-note"
                    aria-label={copy.billingTitle}
                    className="font-mono text-sm font-bold text-ec-cyan transition hover:text-white"
                  >
                    *
                  </a>
                ) : null}
              </div>
              {plan.annual ? (
                <p className="mt-1.5 text-sm text-white/50">
                  {copy.annualPrefix}{" "}
                  {interval === "monthly"
                    ? plan.annual
                    : `${plan.price}${copy.perMonth}`}
                </p>
              ) : null}
              {plan.annualSaving ? (
                <p className="mt-2 w-fit rounded-full border border-[#5EE9B5]/34 bg-[#5EE9B5]/12 px-2.5 py-1 text-xs font-medium text-[#7DF0C4]">
                  {copy.annualSavingPrefix} {plan.annualSaving}
                </p>
              ) : null}

              <p className="mt-4 text-sm leading-6 text-white/62">{plan.tagline}</p>

              <ul className="mt-5 grid flex-1 content-start gap-2.5">
                {plan.highlights.map((highlight) => (
                  <li
                    key={highlight.text}
                    className="flex gap-2.5 text-sm leading-6 text-white/78"
                  >
                    {highlight.soon ? (
                      <Clock
                        aria-hidden
                        className="mt-1 size-4 shrink-0 text-[#F5C15E]"
                      />
                    ) : (
                      <Check
                        aria-hidden
                        className="mt-1 size-4 shrink-0 text-[#5EE9B5]"
                      />
                    )}
                    <span>
                      {highlight.text}
                      {highlight.soon ? (
                        <span className="ml-1.5 whitespace-nowrap text-[0.7rem] font-medium uppercase tracking-[0.1em] text-[#F5C15E]">
                          {copy.soonBadge}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>

              {CHECKOUT_PLAN[plan.id] && plan.live ? (
                <CheckoutButton
                  plan={CHECKOUT_PLAN[plan.id]}
                  onPress={() => reportPlanClick(plan.id)}
                  interval={interval}
                  label={plan.cta}
                  startingLabel={copy.checkoutStarting}
                  errorLabel={copy.checkoutError}
                  emphasis={plan.recommended}
                  currentPlan={currentPlan}
                  locale={locale}
                />
              ) : (
                <Link
                  href={plan.ctaHref}
                  onClick={() => reportPlanClick(plan.id)}
                  className={cn(
                    "mt-6 rounded-full px-6 py-3 text-center text-sm font-semibold transition",
                    plan.live || plan.recommended
                      ? "ec-gradient-bg text-white shadow-[0_8px_24px_rgba(120,60,220,0.35)] hover:opacity-95"
                      : "border border-white/20 text-white/82 hover:border-white/40 hover:text-white"
                  )}
                >
                  {plan.cta}
                </Link>
              )}
            </section>
          ))}
        </div>

        {/* Comparison matrix */}
        <section data-section="table" className="space-y-4">
          <h2 className="font-heading text-2xl font-semibold">{copy.matrixTitle}</h2>

          {/*
            Wide table scrolls inside itself rather than the page.

            `tabIndex={0}` because a region that scrolls has to be reachable by
            keyboard: without it the only way to see the PRO+ column on a phone
            is to drag it, which excludes anyone not using a pointer. Caught by
            axe on mobile-safari and invisible on desktop Chrome, since the table
            fits there and never scrolls at all.

            A focusable region needs a name and a role for a screen reader to
            announce what it just landed in, hence group + aria-label.
          */}
          <div
            tabIndex={0}
            role="group"
            aria-label={copy.matrixTitle}
            className="overflow-x-auto rounded-2xl border border-white/10 bg-[#14101F]/60"
          >
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-white/10 text-left">
                  <th scope="col" className="px-4 py-3 font-medium text-white/54">
                    {copy.columnCapability}
                  </th>
                  {copy.plans.map((plan) => (
                    <th
                      key={plan.id}
                      scope="col"
                      className="px-4 py-3 text-center font-heading font-semibold text-white"
                    >
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {available.map((row) => (
                  <tr
                    key={row.capability}
                    className="border-b border-white/6 last:border-b-0"
                  >
                    <th
                      scope="row"
                      className="px-4 py-3 text-left font-normal text-white/72"
                    >
                      {row.capability}
                    </th>
                    <td className="px-4 py-3 text-center">
                      <PlanCellValue cell={row.free} labels={cellLabels} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <PlanCellValue cell={row.pro} labels={cellLabels} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <PlanCellValue cell={row.proPlus} labels={cellLabels} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {coming.length > 0 ? (
          <section
            data-testid="coming"
            data-section="coming"
            className="rounded-3xl border border-[#F5A524]/22 bg-[#F5A524]/[0.04] p-6"
          >
            <h2 className="flex items-center gap-2.5 font-heading text-lg font-semibold">
              <Clock aria-hidden className="size-4 text-[#F5C15E]" />
              {copy.comingTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/64">{copy.comingBody}</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {coming.map((row) => (
                <li key={row.key} className="text-sm leading-6 text-white/78">
                  {row.capability}
                  <span className="block text-white/54">
                    {copy.soonBadge}. {copy.comingPlan}{" "}
                    {[
                      row.pro.kind === "soon" ? "PRO" : null,
                      row.proPlus.kind === "soon" ? "PRO+" : null,
                    ]
                      .filter(Boolean)
                      .join(" / ")}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Billing transparency — a footnote on the asterisk beside each paid
            price, rather than the full panel it used to be. Same promise, said
            where the prices are, without reading like a warning. */}
        <p
          id="billing-note"
          className="max-w-3xl scroll-mt-24 border-t border-white/8 pt-5 text-sm leading-6 text-white/64"
        >
          <span className="font-mono font-bold text-ec-cyan">*</span> {copy.billingBody}
        </p>

        <section id="faq" data-section="faq" className="scroll-mt-32">
          <p className="ec-eyebrow">{copy.questionsEyebrow}</p>
          <h2 className="mt-3 font-heading text-2xl font-semibold">{copy.questionsTitle}</h2>
          {/* Native details, like the landing's: the answers are in the HTML. */}
          <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
            {copy.questions.map((item) => (
              <details
                key={item.id}
                className="group py-1"
                onToggle={(event) => {
                  if (event.currentTarget.open) {
                    capturePublicSiteEvent("faq_open", {
                      locale,
                      page: "pricing",
                      question: item.id,
                    })
                  }
                }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-base font-medium text-white [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown
                    aria-hidden
                    className="size-4 shrink-0 text-white/60 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="max-w-3xl pb-4 text-sm leading-7 text-white/70">{item.answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-5 text-sm leading-6 text-white/64">
            {copy.questionsMore}{" "}
            <Link
              href={`${localizedPath("/", locale)}#faq`}
              className="font-medium text-ec-cyan underline-offset-4 hover:underline"
            >
              {copy.questionsCta}
            </Link>
          </p>
        </section>
      </div>
    </main>
  )
}
