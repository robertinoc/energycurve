"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import { Check, Info, Minus, X } from "lucide-react"

import { formatTemplate } from "@/lib/content/analysis-copy"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import { localizedPath } from "@/lib/content/locale-routing"
import type { SiteLocale } from "@/lib/content/site-copy"
import {
  COVERAGE_METRICS,
  coverageStatus,
  formatIsLimited,
  type CoverageMetric,
  type ImportCoverage,
} from "@/lib/playlists/import-coverage"

const COPY = DASHBOARD_COPY.importSummary

/** Human names for the tag fields the energy reader looks at. */
const FIELD_LABELS: Record<string, string> = {
  energy_frame: "ENERGY",
  comment: "comment",
  comment2: "comment 2",
  grouping: "grouping",
  lyrics: "lyrics",
  producer: "producer",
  composer: "composer",
  label: "label",
}

/**
 * Said once, right after an import: what came through and what didn't.
 *
 * The distinction that matters is between "your library doesn't have this" and
 * "this file format cannot express this". An alpha user hit the second case
 * with an M3U8, was told nothing, and concluded the reader was broken. A zero
 * with no explanation is the defect; a zero with a reason is information.
 *
 * `nextStep` is how the summary ends. This is the one moment the product has
 * the person's full attention, and for a long time the only thing to click in
 * it was a link to the energy-tags documentation — out of the app. The link is
 * still here for the import it helps, but the summary now closes on what to do
 * with the set that just arrived (components/playlists/analyze-next-step.tsx).
 */
export function ImportSummary({
  coverage,
  importSource,
  locale,
  playlistId,
  neverHadTagEnergy = false,
  nextStep,
}: {
  coverage: ImportCoverage
  importSource: string | null
  locale: SiteLocale
  /** Where the energy gets typed: this set's table. */
  playlistId: string
  /** Earlier imports never carried energy in their tags either: one line is enough. */
  neverHadTagEnergy?: boolean
  /** Rendered last, inside the card. Omitted when there is no step to offer. */
  nextStep?: ReactNode
}) {
  const [dismissed, setDismissed] = useState(false)

  if (dismissed || coverage.tracks === 0) {
    return null
  }

  const noEnergy = coverage.counts.energy === 0
  // What the engine falls back to with no energy value: tempo, else position.
  const used = [
    coverage.counts.bpm > 0
      ? formatTemplate(COPY.usedBpm[locale], { count: coverage.counts.bpm })
      : null,
    coverage.tracks > coverage.counts.bpm
      ? formatTemplate(COPY.usedPosition[locale], {
          count: coverage.tracks - coverage.counts.bpm,
        })
      : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <section
      data-testid="import-summary"
      className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
    >
      <div className="flex items-start gap-2">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-white/40" />
        <h2 className="text-[12.5px] font-medium text-white/82">
          {COPY.title[locale]}
        </h2>
        <span className="text-[12.5px] text-white/44">
          {formatTemplate(COPY.tracks[locale], { count: coverage.tracks })}
        </span>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={COPY.dismiss[locale]}
          className="ml-auto rounded-md p-0.5 text-white/38 transition hover:bg-white/[0.06] hover:text-white/70"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        {COVERAGE_METRICS.map((metric) => (
          <MetricPill
            key={metric}
            metric={metric}
            coverage={coverage}
            importSource={importSource}
            locale={locale}
          />
        ))}
      </dl>

      {formatIsLimited(importSource) ? (
        <p className="mt-3 border-t border-white/[0.07] pt-3 text-[11.5px] leading-5 text-white/56">
          {COPY.m3u8Note[locale]}
        </p>
      ) : null}

      {coverage.energyFields.length > 0 ? (
        <p className="mt-3 text-[11.5px] leading-5 text-white/56">
          {coverage.energyFields.length === 1
            ? formatTemplate(COPY.energyFrom[locale], {
                field:
                  FIELD_LABELS[coverage.energyFields[0].field] ??
                  coverage.energyFields[0].field,
              })
            : formatTemplate(COPY.energyFromMixed[locale], {
                fields: coverage.energyFields
                  .map(
                    (entry) =>
                      `${FIELD_LABELS[entry.field] ?? entry.field} (${entry.count})`
                  )
                  .join(", "),
              })}
        </p>
      ) : null}

      {noEnergy ? (
        <div data-testid="no-energy" className="mt-3 border-t border-white/[0.07] pt-3">
          {neverHadTagEnergy ? (
            <p className="text-[11.5px] leading-5 text-white/70">
              {COPY.noEnergyShort[locale]} {used}.
            </p>
          ) : (
            <>
              <p className="text-[12px] font-medium leading-5 text-white/85">
                {COPY.noEnergyTitle[locale]}
              </p>
              <p className="mt-0.5 text-[11.5px] leading-5 text-white/62">
                {COPY.noEnergyUsed[locale]} {used}.
              </p>
            </>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* A plain anchor: the hash change is what the table listens to. */}
            <a
              href={`/dashboard/playlists/${playlistId}#energy`}
              className="rounded-full border border-[#22D3EE]/35 bg-[#22D3EE]/10 px-3 py-1 text-[12px] font-semibold text-ec-cyan transition hover:bg-[#22D3EE]/16"
            >
              {COPY.addEnergyCta[locale]}
            </a>
            <Link
              href={localizedPath("/energy-tags", locale)}
              className="text-[11.5px] text-white/56 underline decoration-white/20 underline-offset-2 transition hover:text-white"
            >
              {COPY.energyDocsLink[locale]}
            </Link>
          </div>
        </div>
      ) : null}

      {nextStep}
    </section>
  )
}

function MetricPill({
  metric,
  coverage,
  importSource,
  locale,
}: {
  metric: CoverageMetric
  coverage: ImportCoverage
  importSource: string | null
  locale: SiteLocale
}) {
  const status = coverageStatus(coverage, metric, importSource)
  const count = coverage.counts[metric]

  const value =
    status === "unsupported"
      ? COPY.unsupported[locale]
      : status === "full"
        ? formatTemplate(COPY.all[locale], { total: coverage.tracks })
        : status === "none"
          ? COPY.none[locale]
          : formatTemplate(COPY.ofTracks[locale], {
              count,
              total: coverage.tracks,
            })

  return (
    <div className="flex items-center gap-1.5">
      {status === "full" ? (
        <Check aria-hidden className="size-3 shrink-0 text-[#86EFAC]" />
      ) : (
        <Minus aria-hidden className="size-3 shrink-0 text-white/26" />
      )}
      <dt className="text-[11.5px] text-white/54">{COPY[metric][locale]}</dt>
      <dd
        className={
          status === "full"
            ? "font-mono text-[11.5px] text-white/82"
            : status === "unsupported"
              ? "text-[11.5px] italic text-white/40"
              : "font-mono text-[11.5px] text-white/60"
        }
      >
        {value}
      </dd>
    </div>
  )
}
