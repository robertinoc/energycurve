import { withAuth } from "@workos-inc/authkit-nextjs"
import type { Metadata } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import { ArrowLeft, TriangleAlert } from "lucide-react"
import { notFound, redirect } from "next/navigation"

import { AnalysisWorkbench } from "@/components/analysis/analysis-workbench"
import { LocaleToggle } from "@/components/analysis/locale-toggle"
import { deriveFixes, fixIdForIssue } from "@/lib/engine/fixes"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  ANALYSIS_LOCALE_COOKIE,
  toSiteLocale,
} from "@/lib/analysis-locale"
import {
  ANALYSIS_UI,
  CONTEXT_LABELS,
  formatTemplate,
} from "@/lib/content/analysis-copy"
import { buildReturnToHref } from "@/lib/auth/return-to"
import { parseSourceHeader } from "@/lib/playlists/source-entry"
import { GENRE_LABELS } from "@/lib/product/strategy"
import { cn } from "@/lib/utils"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"
import { getProfileBilling } from "@/services/billing-service"
import { getResidencySummary } from "@/services/residency-service"
import { readQuota } from "@/services/usage-service"
import { quotaFor } from "@/lib/product/capabilities"
import { aiOrderingUpgrade } from "@/lib/product/sales-walls"
import { captureServerEvent } from "@/lib/analytics/posthog-server"
import {
  getPlaylistAnalysis,
  MIN_ANALYZABLE_TRACKS,
} from "@/services/analysis-service"

export const metadata: Metadata = {
  title: "Set analysis",
}

export const dynamic = "force-dynamic"

export default async function PlaylistAnalysisPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { user } = await withAuth()

  if (!user) {
    redirect(buildReturnToHref("/login", `/dashboard/playlists/${id}/analysis`))
  }

  const profile = await syncProfileFromWorkOSUser({
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
  })

  const cookieStore = await cookies()
  const locale = toSiteLocale(cookieStore.get(ANALYSIS_LOCALE_COOKIE)?.value)

  const result = await getPlaylistAnalysis(profile.id, id, locale)

  if (!result) {
    notFound()
  }

  const backHref = `/dashboard/playlists/${id}`

  if (result.status === "not_analyzable") {
    const message =
      result.reason === "too_few_tracks"
        ? formatTemplate(ANALYSIS_UI.notAnalyzableTooShort[locale], {
            min: MIN_ANALYZABLE_TRACKS,
          })
        : ANALYSIS_UI.notAnalyzableNoGenre[locale]

    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-8 lg:px-10">
        <Link
          href={backHref}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "w-fit text-white/58 hover:text-white"
          )}
        >
          <ArrowLeft className="size-3.5" />
          {result.playlist.name}
        </Link>

        <div className="flex flex-col items-center gap-3 rounded-[26px] border border-dashed border-white/14 bg-white/[0.02] px-6 py-14 text-center">
          <TriangleAlert className="size-8 text-ec-amber/80" />
          <p className="max-w-md text-sm leading-6 text-white/58">{message}</p>
        </div>
      </div>
    )
  }

  const { playlist, energies, analysis, recommendations } = result

  // The venue check, on the screen that reorders the set. Gated inside the service,
  // so this runs unconditionally and a reader without residency mode gets an empty
  // summary rather than a leaked query. Awaited rather than streamed because the
  // workbench needs it in its first render to avoid a banner popping in late.
  const residency = await getResidencySummary(
    profile.id,
    { id: playlist.id, venue: playlist.venue },
    playlist.tracks.map((track, index) => ({
      artist: track.artist,
      name: track.name,
      position: index + 1,
    }))
  )

  // Redesign (zone 0/1): every issue becomes an actionable fix with concrete
  // reorder operations; the client workbench derives order + score from them.
  // The month's AI-ordering allowance, so the page can say it before the
  // click. Read-only: the server route still decides, and still refuses.
  const billing = await getProfileBilling(profile.id)
  const aiLimit = quotaFor(billing.plan, billing.status, "ai_ordering")
  const aiQuota = await readQuota(profile.id, "ai_ordering", aiLimit)
  // Wall 2 of step 3.1 (docs/conversion-plan.md): with the month spent, the
  // tracklist shows what the next plan gives right under the disabled button.
  // Counted here, where the decision to show it is made: the button is off, so
  // `plan_limit_reached` (fired only on a refused request) never sees this one.
  const aiUpgrade = aiOrderingUpgrade(billing.plan, billing.status)

  if (aiQuota.remaining === 0 && aiUpgrade) {
    captureServerEvent(profile.id, "sales_wall_shown", {
      wall: "ai_ordering_limit",
      plan: billing.plan,
      used: aiQuota.used,
      limit: aiQuota.limit,
    })
  }

  const fixes = deriveFixes({
    trackIds: playlist.tracks.map((track) => track.id),
    energies,
    issues: analysis.issues,
    targetCurve: analysis.targetCurve,
    genre: analysis.genre,
    context: analysis.context,
    baseScore: analysis.setScore,
    scoring: {
      targetShape: result.analysisOptions.targetShape,
      targetAnchors: result.analysisOptions.targetAnchors,
    },
  })

  // Localized, already-interpolated engine copy, joined to fixes by their
  // stable id (panel fallback for advice-only issues + titles).
  const recommendationCopy = recommendations.map((rec) => ({
    id: fixIdForIssue(rec.issue),
    title: rec.title,
    action: rec.action,
    body: rec.body,
  }))

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8 lg:px-10">
      <header className="space-y-4">
          <Link
            href={backHref}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "w-fit text-white/58 hover:text-white"
            )}
          >
            <ArrowLeft className="size-3.5" />
            {playlist.name}
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              {ANALYSIS_UI.heading[locale]}
            </h1>
            {playlist.genre ? (
              <Badge variant="accent">
                {playlist.custom_genre_name ??
                  GENRE_LABELS[playlist.genre] ??
                  playlist.genre}
              </Badge>
            ) : null}
            {playlist.context ? (
              <Badge>
                {playlist.custom_context_name ??
                  CONTEXT_LABELS[playlist.context]?.[locale] ??
                  playlist.context}
              </Badge>
            ) : null}
            <div className="ml-auto">
              <LocaleToggle current={locale} />
            </div>
          </div>
          <p className="max-w-2xl text-sm leading-7 text-white/60">
            {ANALYSIS_UI.subtitle[locale]}
          </p>
        </header>

        {/* Redesign zones 1-4: score header + curve-as-map + fix panel +
            live tracklist + smart ordering. The workbench owns the
            applied/discarded/smart-order state and derives everything else. */}
        <AnalysisWorkbench
          playlistId={playlist.id}
          playlistName={playlist.name}
          importSource={playlist.import_source}
          sourceHeader={parseSourceHeader(playlist.source_header)}
          tracks={playlist.tracks.map((track) => ({
            id: track.id,
            artist: track.artist,
            name: track.name,
            bpm: track.bpm,
            energyScore: track.energy_score,
            sourceUri: track.source_uri,
            musicalKey: track.musical_key,
            musicalKeySource: track.musical_key_source ?? null,
            genre: track.genre,
            comment: track.comment,
            durationSeconds: track.duration_seconds,
            sourcePayload: track.source_payload,
            sourcePayloadFormat: track.source_payload_format,
          }))}
          energies={energies}
          fixes={fixes}
          recommendations={recommendationCopy}
          genre={analysis.genre}
          context={analysis.context}
          baseScore={analysis.setScore}
          targetCurve={analysis.targetCurve}
          analysisOptions={result.analysisOptions}
          residencyRepeats={residency.repeats}
          aiQuota={{ remaining: aiQuota.remaining, limit: aiQuota.limit }}
          aiUpgrade={aiUpgrade}
          scoreGain={result.scoreGain}
          locale={locale}
        />

    </div>
  )
}
