import {
  ArrowRight,
  CalendarClock,
  ChevronDown,
  GitCompareArrows,
  History,
  Library,
  Mail,
  MapPin,
  Printer,
  Search,
  Waves,
  WifiOff,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"

import {
  AmbientGlow,
  EnergyWaveBackdrop,
} from "@/components/marketing/ambient-decor"
import { EnergyCurveLogo } from "@/components/brand/energycurve-logo"
import { CTAButton } from "@/components/marketing/cta-button"
import { HeroToolBox } from "@/components/marketing/hero-tool-box"
import { LandingContactForm } from "@/components/marketing/landing-contact-form"
import { LayerDiagram } from "@/components/marketing/layer-diagram"
import { SectionContainer } from "@/components/marketing/section-container"
import { SectionReveal } from "@/components/marketing/section-reveal"
import { Testimonials } from "@/components/marketing/testimonials"
import { capturePublicSiteEvent, planKey } from "@/lib/analytics/public-site-events"
import { outboundHref, STAGELINK_URL } from "@/lib/attribution/utm"
import { FOUNDER } from "@/lib/content/founder"
import { ResolvedSiteCopy } from "@/lib/content/site-copy"
import { COMPARISONS } from "@/lib/content/compare/comparisons"
import { comparisonPath } from "@/lib/content/compare/paths"
import { isEmptyIndex, localizedPath } from "@/lib/content/locale-routing"
import { cn } from "@/lib/utils"

/**
 * The first screen: what it does, and the thing to do about it.
 *
 * In this order because of what was above the title until 26/12/2026: a logo
 * the bar already shows and a three-box diagram. On a 390 px phone they put the
 * title at 951 px of an 844 px screen, so nobody saw it on arrival. Nothing
 * goes above the h1 again; e2e/landing.spec.ts measures it.
 *
 * Not wrapped in SectionReveal: it is on screen already, so there is no
 * entrance to animate.
 */
export function HeroSection({
  copy,
  signupHref,
}: {
  copy: ResolvedSiteCopy
  signupHref: string
}) {
  return (
    <section
      data-section="hero"
      className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(20,16,31,0.96),rgba(8,5,15,0.98))] px-4 py-6 shadow-[0_32px_90px_rgba(0,0,0,0.38)] sm:px-8 sm:py-12"
    >
      <AmbientGlow tone="violet" className="ambient-drift-slow left-[-6rem] top-[-5rem] h-[18rem] w-[18rem] opacity-55" />
      <AmbientGlow tone="cyan" className="ambient-drift-reverse right-[-4rem] top-[4rem] h-[18rem] w-[18rem] opacity-35" />
      <div className="relative flex flex-col items-center gap-5 text-center sm:gap-6">
        <div className="max-w-4xl space-y-3 sm:space-y-4">
          <h1 className="text-balance font-heading text-[1.75rem] font-semibold leading-[1.14] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
            {copy.hero.title}
          </h1>
          <p className="mx-auto max-w-3xl text-[0.95rem] leading-6 text-white/72 sm:text-lg sm:leading-8">
            {copy.hero.subtitle}
          </p>
        </div>

        <HeroToolBox copy={copy.hero.tool} locale={copy.locale} />

        <div className="flex flex-col items-center gap-3">
          <CTAButton
            href={signupHref}
            variant="secondary"
            onClick={() =>
              capturePublicSiteEvent("hero_click", { locale: copy.locale, button: "signup" })
            }
          >
            <>
              {copy.hero.cta.primary}
              <ArrowRight className="size-4" />
            </>
          </CTAButton>
          <p className="text-sm font-medium text-white/80">{copy.hero.socialProof}</p>
          <p className="text-sm text-white/64">{copy.hero.support}</p>
        </div>
      </div>
    </section>
  )
}

/** Semantic dot colours for the feature points — same scale as the curve markers. */
const featureDot = ["bg-[#A24DE0]", "bg-[#22D3EE]", "bg-[#F0348A]", "bg-[#F5A524]"] as const

/**
 * Intrinsic sizes of the captures in `public/landing/`; the script that takes
 * them, scripts/capture-example-analysis.mjs, prints them. Right values keep the
 * space reserved, so nothing jumps when the picture arrives.
 */
const CAPTURES = {
  en: { wide: { width: 1236, height: 1310 }, phone: { width: 648, height: 758 } },
  es: { wide: { width: 1236, height: 1278 }, phone: { width: 648, height: 758 } },
} as const

/**
 * Two crops of the same screen: the wide one is unreadable at a phone's width.
 * A plain `<picture>`, because the files are already WebP at the size they are
 * shown, and because only the matching one is downloaded, once it is near.
 */
function ExampleAnalysis({ locale, alt }: { locale: "en" | "es"; alt: string }) {
  const { wide, phone } = CAPTURES[locale]
  const base = `/landing/example-analysis-${locale}`

  return (
    <picture>
      <source
        media="(max-width: 639px)"
        srcSet={`${base}-phone.webp`}
        width={phone.width}
        height={phone.height}
      />
      <img
        src={`${base}.webp`}
        width={wide.width}
        height={wide.height}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="h-auto w-full rounded-[20px] border border-white/12"
      />
    </picture>
  )
}

/**
 * How it works, and what you get, in one section.
 *
 * They were two, with a hand-drawn chart in one and an invented set in the
 * other. Now there is one picture and it is the product: the free tool's own
 * reading of the example set, in the page's language.
 */
export function HowItWorksSection({ copy }: { copy: ResolvedSiteCopy }) {
  const toolPath = localizedPath("/tools/energy-curve", copy.locale)

  return (
    <SectionReveal>
      <SectionContainer
        id="how-it-works"
        className="space-y-8 bg-[linear-gradient(180deg,rgba(12,9,23,0.98),rgba(12,9,23,0.98))] sm:p-8"
      >
        <AmbientGlow tone="cyan" className="ambient-drift-reverse right-[-6rem] top-[-4rem] h-[16rem] w-[16rem] opacity-28" />
        <div className="space-y-3">
          <p className="ec-eyebrow">{copy.nav.how}</p>
          <h2 className="max-w-3xl text-balance font-heading text-3xl font-semibold text-white sm:text-4xl">
            {copy.how.title}
          </h2>
        </div>

        <ol className="grid gap-5 lg:grid-cols-3">
          {copy.how.steps.map((step, index) => (
            <li key={step.title} className="border-t border-white/14 pt-4">
              <h3 className="flex items-baseline gap-2.5 text-lg font-medium text-white">
                <span aria-hidden className="font-mono text-sm font-bold text-ec-cyan">
                  {index + 1}
                </span>
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-white/68">{step.description}</p>
              {step.links.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  {step.links.map((link) => (
                    <li key={link.path}>
                      <Link
                        href={localizedPath(link.path, copy.locale)}
                        className="text-sm text-white/72 underline decoration-white/24 underline-offset-4 transition hover:text-[#7DE6F7]"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>

        <div
          id="features"
          data-section="features"
          className="grid scroll-mt-32 gap-7 border-t border-white/8 pt-8 lg:grid-cols-2 lg:items-center lg:gap-10"
        >
          <figure>
            <ExampleAnalysis locale={copy.locale} alt={copy.features.capture.alt} />
            <figcaption className="mt-3 text-sm leading-6 text-white/64">
              {copy.features.capture.caption}
            </figcaption>
          </figure>

          <div className="space-y-6">
            <h3 className="text-balance font-heading text-2xl font-semibold text-white sm:text-3xl">
              {copy.features.title}
            </h3>
            <ul className="grid gap-4">
              {copy.features.cards.map((feature, index) => (
                <li key={feature.key} className="flex gap-3.5">
                  <span
                    aria-hidden
                    className={cn(
                      "mt-2 size-2 shrink-0 rounded-full",
                      featureDot[index % featureDot.length]
                    )}
                  />
                  <p className="text-[0.95rem] leading-7 text-white/68">
                    <strong className="font-semibold text-white">{feature.title}.</strong>{" "}
                    {feature.description}
                  </p>
                </li>
              ))}
            </ul>
            <CTAButton href={toolPath}>
              <>
                {copy.how.cta}
                <ArrowRight className="size-4" />
              </>
            </CTAButton>
          </div>
        </div>
      </SectionContainer>
    </SectionReveal>
  )
}

export function DifferentiationSection({ copy }: { copy: ResolvedSiteCopy }) {
  return (
    <SectionReveal>
      <SectionContainer className="bg-[linear-gradient(135deg,rgba(162,77,224,0.14),rgba(34,211,238,0.06),rgba(76,110,245,0.10))] sm:p-8">
        <AmbientGlow tone="blend" className="ambient-drift-slow right-[-5rem] top-[-5rem] h-[18rem] w-[18rem] opacity-45" />
        <p className="ec-eyebrow">{copy.ui.differentiation}</p>
        <h2 className="mt-3 max-w-3xl text-balance font-heading text-3xl font-semibold text-white sm:text-4xl">
          {copy.diff.title}
        </h2>
        <p className="mt-3 max-w-3xl text-base leading-7 text-white/70">{copy.diff.body}</p>
        <div className="mt-6">
          <LayerDiagram copy={copy} />
        </div>
      </SectionContainer>
    </SectionReveal>
  )
}

/**
 * One icon per capability shown in the plans section. Keyed by capability (not
 * position) so reordering the copy can't silently shuffle the icons.
 */
const loopIcons = {
  slot_aware_planning: CalendarClock,
  named_curve_shapes: Waves,
  gig_mode: WifiOff,
  printable_set_sheet: Printer,
  residency_mode: MapPin,
  planned_vs_played: GitCompareArrows,
  version_history: History,
  title_lookup: Search,
  global_library: Library,
} as const

const loopPlanBadge = {
  pro: "border border-[#A24DE0]/55 bg-[#A24DE0]/13 text-[#D9C2F5]",
  pro_plus: "ec-gradient-bg text-white",
} as const

/**
 * The plans, and what the paid ones add. One section since 26/12/2026: "The
 * loop" listed the paid features and "Plans" listed the prices, half a page
 * apart, and between them they said three times that everything stays free. The
 * promise is said once, in `teaserBody`; the rest says what PRO is for.
 */
export function PlansSection({ copy }: { copy: ResolvedSiteCopy }) {
  const pricingPath = localizedPath("/pricing", copy.locale)

  return (
    <SectionReveal>
      <SectionContainer
        id="pricing"
        className="space-y-7 bg-[linear-gradient(180deg,rgba(12,9,23,0.98),rgba(12,9,23,0.98))] sm:p-8"
      >
        <div className="space-y-3">
          <p className="ec-eyebrow">{copy.pricing.eyebrow}</p>
          <h2 className="max-w-3xl text-balance font-heading text-3xl font-semibold text-white sm:text-4xl">
            {copy.pricing.teaserTitle}
          </h2>
          <p className="max-w-3xl text-base leading-7 text-white/68">
            {copy.pricing.teaserBody}
          </p>
        </div>

        <div className="grid gap-4 pt-1 sm:grid-cols-3">
          {copy.pricing.plans.map((plan) => (
            <Link
              key={plan.id}
              href={pricingPath}
              onClick={() =>
                capturePublicSiteEvent("plan_click", {
                  locale: copy.locale,
                  page: "landing",
                  plan: planKey(plan.id),
                })
              }
              className={cn(
                "relative rounded-2xl border p-5 transition hover:-translate-y-1",
                plan.recommended
                  ? "border-[#A24DE0]/50 bg-[linear-gradient(165deg,rgba(162,77,224,0.18),rgba(20,16,31,0.9))] shadow-[0_16px_40px_rgba(120,60,220,0.2)] hover:border-[#A24DE0]/70"
                  : "border-white/10 bg-white/[0.03] hover:border-white/20"
              )}
            >
              {plan.recommended ? (
                <span className="ec-gradient-bg absolute -top-2.5 left-5 rounded-full px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-white">
                  {copy.pricing.recommendedBadge}
                </span>
              ) : null}
              <span className="font-heading text-base font-semibold text-white">
                {plan.name}
              </span>
              <p className="mt-2 font-heading text-2xl font-semibold tracking-tight text-white">
                {plan.price}
                {plan.annual ? (
                  <span className="ml-1 text-sm font-normal text-white/60">
                    {copy.pricing.perMonth}
                  </span>
                ) : null}
              </p>
              <p className="mt-2 text-sm leading-6 text-white/64">{plan.tagline}</p>
            </Link>
          ))}
        </div>

        {/* `loop` keeps the old section's address: links to /#loop exist. */}
        <div id="loop" className="scroll-mt-32 border-t border-white/8 pt-6">
          <h3 className="font-heading text-xl font-semibold text-white">{copy.loop.title}</h3>
          <div className="mt-5 grid gap-x-8 gap-y-7 lg:grid-cols-3">
            {copy.loop.stages.map((stage) => (
              <div key={stage.title}>
                <h4 className="font-mono text-[0.78rem] font-bold uppercase tracking-[0.16em] text-ec-cyan">
                  {stage.title}
                </h4>
                <ul className="mt-3 grid gap-4">
                  {stage.items.map((item) => {
                    const Icon = loopIcons[item.capability as keyof typeof loopIcons]
                    return (
                      <li key={item.capability}>
                        <p className="flex items-center gap-2 text-[0.95rem] font-semibold text-white">
                          {Icon ? (
                            <Icon aria-hidden className="size-4 shrink-0 text-[#22d3ee]/90" />
                          ) : null}
                          {item.title}
                          <span
                            className={cn(
                              "ml-auto shrink-0 rounded-full px-2 py-0.5 text-[0.6rem] font-semibold tracking-[0.1em]",
                              loopPlanBadge[item.plan]
                            )}
                          >
                            {item.plan === "pro" ? "PRO" : "PRO+"}
                          </span>
                        </p>
                        <p className="mt-1 text-sm leading-6 text-white/64">{item.desc}</p>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <CTAButton
          href={pricingPath}
          onClick={() =>
            capturePublicSiteEvent("plan_click", {
              locale: copy.locale,
              page: "landing",
              plan: "all",
            })
          }
        >
          <>
            {copy.pricing.teaserCta}
            <ArrowRight className="size-4" />
          </>
        </CTAButton>
      </SectionContainer>
    </SectionReveal>
  )
}

/** Who built it, in the first person, with a name under it. */
export function StorySection({ copy }: { copy: ResolvedSiteCopy }) {
  return (
    <SectionReveal>
      <SectionContainer
        id="story"
        className="bg-[linear-gradient(180deg,rgba(12,9,23,0.98),rgba(12,12,18,0.98))] sm:p-8"
      >
        <AmbientGlow tone="magenta" className="ambient-drift-slow left-[-5rem] top-[-4rem] h-[14rem] w-[14rem] opacity-20" />
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
          <div>
            <p className="ec-eyebrow">{copy.nav.story}</p>
            <h2 className="mt-3 text-balance font-heading text-3xl font-semibold text-white sm:text-4xl">
              {copy.story.title}
            </h2>
            <div className="mt-5 flex items-center gap-4" data-testid="founder">
              {FOUNDER.photo ? (
                <Image
                  src={FOUNDER.photo}
                  alt={FOUNDER.name}
                  width={72}
                  height={72}
                  className="size-[72px] rounded-full border border-white/14 object-cover"
                />
              ) : null}
              <p className="text-sm leading-6 text-white/64">
                <span className="block text-base font-semibold text-white">
                  {FOUNDER.name}, {FOUNDER.artistName}
                </span>
                {copy.story.founderRole}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {copy.story.paragraphs.map((paragraph) => (
              <p key={paragraph} className="text-base leading-7 text-white/70">
                {paragraph}
              </p>
            ))}
            <p className="border-t border-white/8 pt-4 text-sm leading-6 text-white/64">
              {copy.suite.body}{" "}
              <a
                href={outboundHref(STAGELINK_URL, { medium: "crosspromo", campaign: "landing-suite" })}
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap font-medium text-white/78 underline decoration-white/24 underline-offset-4 transition hover:text-[#7DE6F7]"
              >
                {copy.suite.link}
              </a>
            </p>
          </div>
        </div>
        <Testimonials locale={copy.locale} />
      </SectionContainer>
    </SectionReveal>
  )
}

export function FaqSection({ copy }: { copy: ResolvedSiteCopy }) {
  return (
    <SectionReveal>
      <SectionContainer
        id="faq"
        className="space-y-5 bg-[linear-gradient(180deg,rgba(12,9,23,0.98),rgba(12,9,23,0.98)),radial-gradient(circle_at_88%_12%,rgba(162,77,224,0.12),transparent_26%)]"
      >
        <div className="space-y-3">
          <p className="ec-eyebrow">
            {copy.faq.eyebrow}
          </p>
          <h2 className="text-3xl font-heading font-semibold text-white sm:text-4xl">
            {copy.faq.title}
          </h2>
          <p className="max-w-3xl text-base leading-7 text-white/62">{copy.faq.intro}</p>
        </div>

        {/* Native <details> so every answer ships in the HTML even while
            collapsed — crawlers and answer engines read it without running JS. */}
        <div className="divide-y divide-white/8 border-t border-white/8">
          {copy.faq.items.map((item) => (
            <details
              key={item.id}
              className="group py-4"
              onToggle={(event) => {
                if (event.currentTarget.open) {
                  capturePublicSiteEvent("faq_open", {
                    locale: copy.locale,
                    page: "landing",
                    question: item.id,
                  })
                }
              }}
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-left">
                <h3 className="text-base font-heading font-medium text-white/88 transition group-hover:text-white sm:text-lg">
                  {item.question}
                </h3>
                <ChevronDown
                  aria-hidden
                  className="mt-1 size-5 shrink-0 text-white/60 transition group-open:rotate-180"
                />
              </summary>
              <p className="mt-3 max-w-3xl pr-9 text-sm leading-7 text-white/62">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </SectionContainer>
    </SectionReveal>
  )
}

/** The last call and the contact form: one place to act, one to ask. */
export function ContactSection({
  copy,
  signupHref,
}: {
  copy: ResolvedSiteCopy
  signupHref: string
}) {
  return (
    <SectionReveal>
      <SectionContainer
        id="contact"
        className="bg-[linear-gradient(135deg,rgba(162,77,224,0.14),rgba(34,211,238,0.06),rgba(76,110,245,0.10))] sm:p-8"
      >
        <EnergyWaveBackdrop className="right-[-2rem] top-0 h-full w-[52%] opacity-18" />
        <div className="relative grid gap-8 lg:grid-cols-2 lg:gap-10">
          <div className="space-y-4">
            <h2 className="text-balance font-heading text-3xl font-semibold text-white sm:text-4xl">
              {copy.cta.title}
            </h2>
            <p className="text-base leading-7 text-white/70">{copy.cta.subtitle}</p>
            <CTAButton href={signupHref}>
              <>
                {copy.cta.primary}
                <ArrowRight className="size-4" />
              </>
            </CTAButton>
          </div>

          <div className="space-y-4 rounded-[22px] border border-white/10 bg-black/30 p-5">
            <div>
              <h3 className="font-heading text-xl font-semibold text-white">
                {copy.contact.title}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-white/68">
                {copy.contact.description}
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm text-white/64">
                <Mail aria-hidden className="size-4 shrink-0" />
                {copy.ui.directContact}:{" "}
                <a
                  href="mailto:hello@energycurve.app"
                  className="font-medium text-white transition hover:text-[#7DE6F7]"
                >
                  hello@energycurve.app
                </a>
              </p>
            </div>
            <LandingContactForm copy={copy.contact} />
          </div>
        </div>
      </SectionContainer>
    </SectionReveal>
  )
}

function FooterColumn({
  heading,
  links,
}: {
  heading: string
  links: { href: string; label: string; external?: boolean }[]
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="ec-eyebrow text-[0.7rem]">{heading}</p>
      <nav className="flex flex-col gap-2">
        {links.map((link) => (
          <a
            key={link.label}
            href={link.href}
            {...(link.external ? { target: "_blank", rel: "noreferrer" } : {})}
            className="text-sm font-medium text-white/64 transition hover:text-white"
          >
            {link.label}
          </a>
        ))}
      </nav>
    </div>
  )
}

export function FooterSection({
  copy,
  onLanding = true,
}: {
  copy: ResolvedSiteCopy
  /**
   * False when the footer sits under a content page (lote 18). The product
   * column links to sections of the landing — `#features`, `#faq` — and on any
   * other page a bare `#features` points at nothing, so there they carry the
   * landing's path in front.
   */
  onLanding?: boolean
}) {
  const section = (anchor: string) =>
    onLanding ? anchor : `${localizedPath("/", copy.locale)}${anchor}`

  return (
    <footer className="flex flex-col gap-10 border-t border-white/8 pt-8 text-sm text-white/64">
      <div className="flex flex-col gap-10 md:flex-row md:justify-between">
        {/* Brand */}
        <div className="max-w-xs space-y-4">
          <EnergyCurveLogo kind="horizontal" size="md" tone="light" />
          <p className="text-sm leading-6 text-white/52">{copy.footer.description}</p>
          <p className="text-sm leading-6 text-white/52">
            {copy.footer.family.split("StageLink").map((part, index, parts) => (
              <span key={index}>
                {part}
                {index < parts.length - 1 ? (
                  <a
                    href={outboundHref(STAGELINK_URL, { medium: "crosspromo", campaign: "footer-family" })}
                    target="_blank"
                    rel="noreferrer"
                    className="text-white/72 underline decoration-white/24 underline-offset-4 transition hover:text-[#7DE6F7]"
                  >
                    StageLink
                  </a>
                ) : null}
              </span>
            ))}
          </p>
          <p className="text-[0.8rem] leading-5 text-white/64">{copy.footer.billing}</p>
        </div>

        {/* Link columns */}
        <div className="flex flex-col gap-8 sm:flex-row sm:gap-14">
          {/* Product is what EnergyCurve is; Resources is everything around it.
              The FAQ answers questions about the product but it is a place you
              go to look something up, so it belongs here. */}
          <FooterColumn
            heading={copy.footer.product}
            links={[
              { href: section("#how-it-works"), label: copy.nav.how },
              { href: section("#features"), label: copy.nav.features },
              { href: section("#story"), label: copy.nav.story },
              { href: section("#contact"), label: copy.nav.contact },
            ]}
          />
          {/* A column of their own rather than four more rows under Resources.
              Without a link each, these pages would be reachable only from the
              sitemap — the orphaning the blog and the glossary entries above
              were added to fix. There is no `/compare` index to link instead:
              four pages do not need a list, and an index with nothing to say is
              the shape lote 8 spent a task removing. */}
          <FooterColumn
            heading={copy.footer.comparisons}
            links={COMPARISONS.map((comparison) => ({
              href: comparisonPath(comparison, copy.locale),
              label: comparison.footerLabel?.[copy.locale] ?? comparison.competitor,
            }))}
          />
          <FooterColumn
            heading={copy.footer.resources}
            links={[
              { href: section("#faq"), label: copy.nav.faq },
              {
                href: localizedPath("/pricing", copy.locale),
                label: copy.pricing.navLabel,
              },
              // Above the blog because it is the one resource here a stranger
              // can use without an account — and the page most likely to be the
              // first thing they ever see of us.
              {
                href: localizedPath("/tools/energy-curve", copy.locale),
                label: copy.footer.freeTool,
              },
              // The index the four tools hang off (lote 19). Lote 18 put this
              // footer under every content page and `/tools` stayed at one
              // inbound page — the landing's menu — because this column linked
              // the tool and never the hub. Measured with
              // scripts/inbound-links.mjs; docs/seo/enlazado-interno-2026-10.md.
              {
                href: localizedPath("/tools", copy.locale),
                label: copy.footer.toolsHub,
              },
              // Without this the blog is orphaned: only the sitemap reaches it.
              { href: localizedPath("/blog", copy.locale), label: copy.footer.blog },
              // Same reason as the blog. The glossary is forty-two pages that
              // otherwise hang off nothing but the sitemap and each other.
              {
                href: localizedPath("/glossary", copy.locale),
                label: copy.footer.glossary,
              },
              // The published harmonic table (lote 13). Reachable from the
              // wheel, the glossary and the guide; the footer is what makes it
              // one link away from every landing.
              {
                href: localizedPath("/harmonic-mixing-cheat-sheet", copy.locale),
                label: copy.footer.harmonicCheatSheet,
              },
              // Offered only while there is something to open. The guides
              // index has listed nothing since #237, so the footer was sending
              // readers to an empty page — and unlike the `noindex`, that is a
              // person arriving, not a crawler. Same predicate as the
              // indexability rule, so the link and the sitemap cannot disagree.
              ...(isEmptyIndex("/guide")
                ? []
                : [
                    {
                      href: localizedPath("/guide", copy.locale),
                      label: copy.footer.guides,
                    },
                  ]),
              // The two reference pages. Until now the only public pages that
              // linked to them were the free tool and a handful of glossary and
              // guide entries — everything else reached them through the
              // sitemap, which is the slow half of the job. They answer the two
              // questions a DJ has *before* exporting a playlist, so the footer
              // is where somebody who has not hit the problem yet finds them.
              {
                href: localizedPath("/import-formats", copy.locale),
                label: copy.footer.importFormats,
              },
              {
                href: localizedPath("/energy-tags", copy.locale),
                label: copy.footer.energyTags,
              },
              {
                href: localizedPath("/install", copy.locale),
                label: copy.install.footerLink,
              },
              // The sister product, as a resource: someone preparing sets is a
              // candidate for the rest of the family, and the traffic runs both ways.
              {
                href: outboundHref(STAGELINK_URL, {
                  medium: "crosspromo",
                  campaign: "footer-resources",
                }),
                label: copy.footer.stagelink,
                external: true,
              },
            ]}
          />
          <FooterColumn
            heading={copy.footer.legal}
            links={[
              {
                href: localizedPath("/privacy", copy.locale),
                label: copy.footer.privacy,
              },
              {
                href: localizedPath("/terms", copy.locale),
                label: copy.footer.terms,
              },
              {
                href: localizedPath("/cookie-policy", copy.locale),
                label: copy.footer.cookies,
              },
            ]}
          />
        </div>
      </div>

      {/* Bottom bar */}
      <div className="flex flex-col gap-1.5 border-t border-white/8 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="ec-gradient-text font-medium">{copy.footer.madeIn}</p>
        <p>{copy.footer.rights}</p>
      </div>
    </footer>
  )
}
