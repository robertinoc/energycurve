import { withAuth } from "@workos-inc/authkit-nextjs"
import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowLeft,
  AudioWaveform,
  GitCompare,
  History,
  Printer,
  Radio,
} from "lucide-react"
import { notFound, redirect } from "next/navigation"

import { AnalyzeLink } from "@/components/playlists/analyze-link"
import { AnalyzeNextStep } from "@/components/playlists/analyze-next-step"
import { PlaylistExportButton } from "@/components/playlists/playlist-export-button"
import { PlaylistHeaderBar } from "@/components/playlists/playlist-header-bar"
import { PlaylistHeaderEdit } from "@/components/playlists/playlist-header-edit"
import { ImportSummary } from "@/components/playlists/import-summary"
import { PlaylistStatsPills } from "@/components/playlists/playlist-stats-pills"
import { PlaylistWorkspace } from "@/components/playlists/playlist-workspace"
import { TransitionList } from "@/components/playlists/transition-list"
import { SaveShapeButton } from "@/components/playlists/save-shape-button"
import { ShareCurveButton } from "@/components/playlists/share-curve-button"
import { AudioEnrich } from "@/components/playlists/audio-enrich"
import { TitleLookup } from "@/components/playlists/title-lookup"
import { CollaboratorsPanel } from "@/components/playlists/collaborators-panel"
import { SuggestionThread } from "@/components/playlists/suggestion-thread"
import {
  VersionHistory,
  type VersionSummary,
} from "@/components/playlists/version-history"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { buildReturnToHref } from "@/lib/auth/return-to"
import {
  CONTEXT_COPY,
  CURVE_SHAPE_COPY,
  DASHBOARD_COPY,
} from "@/lib/content/dashboard-copy"
import type { ExportPlaylist } from "@/lib/playlists/export"
import { importCoverage } from "@/lib/playlists/import-coverage"
import {
  isSourcePayloadFormat,
  parseSourceHeader,
} from "@/lib/playlists/source-entry"
import {
  GENRE_LABELS,
  parseCurveShape,
  type CurveShape,
} from "@/lib/product/strategy"
import { sameOrder, snapshotOf } from "@/lib/playlists/versions"
import { buildShareToken } from "@/lib/playlists/share-token"
import { resolveTrackEnergies } from "@/lib/engine/energy-score"
import { rateTransitions } from "@/lib/engine/transitions"
import { can } from "@/lib/product/capabilities"
import { SITE_URL } from "@/lib/seo"
import { getRequestLocale } from "@/lib/server-locale"
import { cn } from "@/lib/utils"
import {
  getProfileKeyNotation,
  syncProfileFromWorkOSUser,
} from "@/services/profile-service"
import { getProfileBilling } from "@/services/billing-service"
import { isTitleLookupConfigured } from "@/services/title-lookup-service"
import {
  listCollaborators,
  listSuggestions,
} from "@/services/collaboration-service"
import { listCurveTemplates } from "@/services/curve-template-service"
import { listVersions } from "@/services/version-service"
import {
  neverImportedTagEnergy,
  getOwnedPlaylistWithTracks } from "@/services/playlist-service"
import { ImportArriving } from "@/components/playlists/import-arriving"
import { importStillArriving } from "@/lib/playlists/import-arrival"
import {
  analyzeEmphasis,
  showsAnalyzeNextStep,
} from "@/lib/playlists/analyze-prompt"
import { getAnalysisStatus } from "@/services/analysis-history-service"
import { getResidencySummary } from "@/services/residency-service"

export const metadata: Metadata = {
  title: "Playlist",
}

export const dynamic = "force-dynamic"

export default async function PlaylistDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ imported?: string }>
}) {
  const { id } = await params
  // Set by the import redirect. The summary is shown once, on arrival, rather
  // than living on the page forever — it answers "what just happened", and a
  // week later that is no longer the question.
  const justImported = (await searchParams).imported === "1"
  const { user } = await withAuth()

  if (!user) {
    redirect(buildReturnToHref("/login", `/dashboard/playlists/${id}`))
  }

  const profile = await syncProfileFromWorkOSUser({
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
  })

  const [playlist, billing, keyNotation, analysisStatus] = await Promise.all([
    getOwnedPlaylistWithTracks(profile.id, id),
    getProfileBilling(profile.id),
    getProfileKeyNotation(profile.id),
    // Whether this set was ever analysed: it decides what the page leads with.
    getAnalysisStatus(profile.id, id),
  ])

  if (!playlist) {
    notFound()
  }

  const locale = await getRequestLocale()

  // IMP.1: an import whose tracks are still being written renders as what it
  // is, and refreshes itself, instead of as a finished empty set with Export
  // disabled. Server time on purpose — the window is measured against the row's
  // created_at, which the database wrote.
  if (
    importStillArriving(
      {
        importSource: playlist.import_source,
        trackCount: playlist.tracks.length,
        createdAt: playlist.created_at,
      },
      // eslint-disable-next-line react-hooks/purity -- a request-time read, not render state
      Date.now()
    )
  ) {
    return (
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8 lg:px-10">
        <h1 className="font-heading text-2xl font-bold text-ec-text">{playlist.name}</h1>
        <ImportArriving locale={locale} />
      </div>
    )
  }
  const canShareSet = can(billing.plan, billing.status, "b2b_sets")
  const canMeasureAudio = can(billing.plan, billing.status, "audio_analysis")
  // Hidden entirely with no key configured, rather than shown and failing: an
  // offer that can't be taken is worse than no offer.
  const canLookUpTitles = can(billing.plan, billing.status, "title_lookup")
  const lookupConfigured = isTitleLookupConfigured()

  // How many tracks would gain something. Shown as the reason to bother rather
  // than offering the panel to a set that's already fully measured.
  const tracksWithoutBpm = playlist.tracks.filter(
    (track) => track.bpm === null
  ).length

  // Both reads are gated the same way as the panel that renders them, so a
  // non-PRO+ page load doesn't pay for a feature it won't show.
  const [collaborators, suggestions] = canShareSet
    ? await Promise.all([
        listCollaborators(profile.id, id),
        listSuggestions(id, profile.id),
      ])
    : [[], []]

  const copy = DASHBOARD_COPY.playlistDetail

  // A set nobody analysed yet leads with the analysis; one that has an analysis
  // keeps the row it always had. And what the analysis gives is said once, on
  // arrival — see lib/playlists/analyze-prompt.ts for why those are two things.
  const analyzePrompt = {
    status: analysisStatus,
    trackCount: playlist.tracks.length,
  }
  const emphasis = analyzeEmphasis(analyzePrompt)
  const neverAnalyzed = emphasis === "lead"
  const showNextStep = showsAnalyzeNextStep({ ...analyzePrompt, justImported })
  // The import summary is only for files: a pasted tracklist has no tags to
  // have read. When it shows, the next step is how it ends; when it does not,
  // the same note stands on its own.
  const showImportSummary = justImported && playlist.import_source !== "text"
  const neverHadTagEnergy =
    showImportSummary && playlist.tracks.every((track) => track.energy_score === null)
      ? await neverImportedTagEnergy(profile.id, playlist)
      : false
  const canPrintSetSheet = can(
    billing.plan,
    billing.status,
    "printable_set_sheet"
  )
  const canReadHistory = can(billing.plan, billing.status, "version_history")
  const canSeeTransitions = can(
    billing.plan,
    billing.status,
    "transition_suggestions"
  )

  // Only fetched for the plan that can use them; everyone else gets an empty
  // list and a selector with just the built-ins.
  const curveTemplates = can(
    billing.plan,
    billing.status,
    "custom_curve_templates"
  )
    ? (await listCurveTemplates(profile.id)).map((template) => ({
        id: template.id,
        name: template.name,
      }))
    : []

  const canSaveShapes = can(
    billing.plan,
    billing.status,
    "custom_curve_templates"
  )
  const canCompareSets = can(billing.plan, billing.status, "set_comparator")
  const canUseGigMode = can(billing.plan, billing.status, "gig_mode")

  // Free on every plan on purpose: this is the only growth loop in the roadmap,
  // and paywalling your own advertising is self-defeating. Null when no signing
  // secret is configured, which hides the button rather than minting dead links.
  const shareToken = buildShareToken(playlist.id)
  const shareUrl = shareToken ? `${SITE_URL}/c/${shareToken}` : null

  // The gate lives inside the service, so this call is safe to make unconditionally
  // and a non-PRO+ reader gets an empty summary rather than a leaked query.
  const residency = await getResidencySummary(
    profile.id,
    { id: playlist.id, venue: playlist.venue },
    playlist.tracks.map((track, index) => ({
      artist: track.artist,
      name: track.name,
      position: index + 1,
    }))
  )

  // Not queried at all when the reader can't see it. Versions are still being
  // *recorded* for them — the history is waiting the day they upgrade.
  const versions = canReadHistory ? await listVersions(playlist.id) : []
  const currentOrder = snapshotOf(playlist.tracks)
  const versionSummaries: VersionSummary[] = versions.map((version) => ({
    id: version.id,
    kind: version.kind,
    trackCount: version.tracks.length,
    setScore: version.setScore,
    createdAt: version.createdAt,
    isCurrent: sameOrder(version.tracks, currentOrder),
  }))

  /**
   * The energies the tracklist renders, computed here too so an export carries
   * the number the DJ is looking at.
   *
   * `tracks.energy_score` is only the raw imported tag, and it is null for
   * every library that never had one — so "write energy into the comment tag"
   * wrote nothing at all for exactly the people who ticked it.
   */
  const resolvedEnergies = resolveTrackEnergies(
    playlist.tracks,
    playlist.context,
    playlist.genre
  )

  const exportPlaylist: ExportPlaylist = {
    name: playlist.name,
    importSource: playlist.import_source,
    sourceHeader: parseSourceHeader(playlist.source_header),
    tracks: playlist.tracks.map((track, index) => ({
      position: track.position,
      artist: track.artist,
      name: track.name,
      bpm: track.bpm,
      energyScore: resolvedEnergies[index]?.score ?? track.energy_score,
      // Raw authored tag for the CSV Energy column — an estimate stays blank so
      // the round-trip doesn't turn it into a read value (J.2). See ExportTrack.
      authoredEnergy: track.energy_score,
      sourceUri: track.source_uri,
      musicalKey: track.musical_key,
      musicalKeySource: track.musical_key_source ?? null,
      genre: track.genre,
      comment: track.comment,
      durationSeconds: track.duration_seconds,
      sourcePayload: track.source_payload,
      sourcePayloadFormat: isSourcePayloadFormat(track.source_payload_format)
        ? track.source_payload_format
        : null,
    })),
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8 lg:px-10">
      <header className="space-y-4">
          <PlaylistHeaderBar
            emphasis={emphasis}
            hint={DASHBOARD_COPY.analyzeNext.hint[locale]}
            moreLabel={DASHBOARD_COPY.analyzeNext.moreActions[locale]}
            back={
              <Link
                href="/dashboard/playlists"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "sm" }),
                  "w-fit text-white/58 hover:text-white"
                )}
              >
                <ArrowLeft className="size-3.5" />
                {copy.back[locale]}
              </Link>
            }
            analyze={
              <AnalyzeLink
                playlistId={playlist.id}
                placement="header"
                firstAnalysis={neverAnalyzed}
                locale={locale}
                className={cn(
                  buttonVariants({ size: neverAnalyzed ? "lg" : "default" }),
                  neverAnalyzed && "w-full sm:w-auto"
                )}
              >
                <AudioWaveform className="size-4" />
                {copy.analyzeSet[locale]}
              </AnalyzeLink>
            }
            secondary={
              <>
                {/*
                  Shown to everyone, PRO or not. A feature nobody can see converts
                  nobody — an unentitled DJ lands on the page that explains it
                  instead of on the sheet, and the route enforces that itself.
                */}
                {/* Same shape as the set sheet below: visible to everyone, and the
                    route — not this link — is what enforces the plan. */}
                <Link
                  href={
                    canUseGigMode
                      ? `/dashboard/playlists/${playlist.id}/gig`
                      : "/pricing"
                  }
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "w-fit text-white/58 hover:text-white"
                  )}
                >
                  <Radio className="size-4" />
                  {copy.gigMode[locale]}
                  {canUseGigMode ? null : (
                    <span className="rounded border border-white/20 px-1 text-[10px] font-semibold uppercase tracking-wide text-white/50">
                      pro+
                    </span>
                  )}
                </Link>
                <Link
                  href={
                    canPrintSetSheet
                      ? `/dashboard/playlists/${playlist.id}/set-sheet`
                      : "/pricing"
                  }
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "w-fit text-white/58 hover:text-white"
                  )}
                >
                  <Printer className="size-4" />
                  {copy.setSheet[locale]}
                  {canPrintSetSheet ? null : (
                    <span className="rounded border border-white/20 px-1 text-[10px] font-semibold uppercase tracking-wide text-white/50">
                      pro
                    </span>
                  )}
                </Link>
                <Link
                  href={
                    canCompareSets
                      ? `/dashboard/playlists/${playlist.id}/compare`
                      : "/pricing"
                  }
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "sm" }),
                    "w-fit text-white/58 hover:text-white"
                  )}
                >
                  <GitCompare className="size-4" />
                  {DASHBOARD_COPY.compare.title[locale]}
                  {canCompareSets ? null : (
                    <span className="rounded border border-white/20 px-1 text-[10px] font-semibold uppercase tracking-wide text-white/50">
                      pro+
                    </span>
                  )}
                </Link>
                {shareUrl ? (
                  <ShareCurveButton url={shareUrl} locale={locale} />
                ) : null}
                {canSaveShapes ? (
                  <SaveShapeButton playlistId={playlist.id} locale={locale} />
                ) : null}
                <PlaylistExportButton
                  playlist={exportPlaylist}
                  locale={locale}
                  quiet={neverAnalyzed}
                  menuSpansRow
                />
              </>
            }
          />

          <div className="space-y-3">
            <PlaylistHeaderEdit
              playlistId={playlist.id}
              name={playlist.name}
              description={playlist.description}
            venue={playlist.venue}
              slotStartMinutes={playlist.slot_start_minutes}
              slotEndMinutes={playlist.slot_end_minutes}
              targetShape={parseCurveShape(playlist.target_shape)}
              targetTemplateId={playlist.target_template_id}
              templates={curveTemplates}
              locale={locale}
            />
            <div className="flex flex-wrap items-center gap-2">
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
                    CONTEXT_COPY[playlist.context]?.[locale] ??
                    playlist.context}
                </Badge>
              ) : null}
              {parseCurveShape(playlist.target_shape) ? (
                <Badge>
                  {
                    CURVE_SHAPE_COPY[
                      parseCurveShape(playlist.target_shape) as CurveShape
                    ].label[locale]
                  }
                </Badge>
              ) : null}
              <PlaylistStatsPills
                tracks={playlist.tracks}
                genre={playlist.genre}
                context={playlist.context}
                locale={locale}
              />
            </div>
          </div>
        </header>

        {/* Not for pasted tracklists: a paste has no tags to have read, so
            "no energy found in your tags" would be an answer to a question
            nobody asked. */}
        {showImportSummary ? (
          <ImportSummary
            coverage={importCoverage(
              playlist.tracks.map((track) => ({
                bpm: track.bpm,
                musicalKey: track.musical_key,
                genre: track.genre,
                energyScore: track.energy_score,
                durationSeconds: track.duration_seconds,
                energySource: track.energy_source,
              }))
            )}
            importSource={playlist.import_source}
            locale={locale}
            playlistId={playlist.id}
            neverHadTagEnergy={neverHadTagEnergy}
            nextStep={
              showNextStep ? (
                <AnalyzeNextStep playlistId={playlist.id} locale={locale} embedded />
              ) : null
            }
          />
        ) : showNextStep ? (
          <AnalyzeNextStep playlistId={playlist.id} locale={locale} />
        ) : null}

      {/* Residency warnings, right under the header: they change what the DJ does
          with this set, so they belong above the tracklist rather than below it. */}
      {residency.repeats.length > 0 ? (
        <section className="rounded-xl border border-ec-amber/40 bg-ec-amber/10 p-4">
          <h2 className="flex items-center gap-2 font-heading text-sm font-bold text-ec-text">
            <History className="size-4 text-ec-amber" />
            You played these at {residency.venue} recently
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm text-ec-text-muted">
            {residency.repeats.map((repeat) => (
              <li key={`${repeat.position}-${repeat.name}`}>
                <span className="tabular-nums text-ec-text-dim">
                  #{repeat.position}
                </span>{" "}
                <span className="text-ec-text">
                  {repeat.artist} — {repeat.name}
                </span>{" "}
                <span className="text-ec-text-dim">
                  {repeat.setsAgo === 1
                    ? "last date here"
                    : `${repeat.setsAgo} dates ago here`}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ec-text-dim">
            {/* Said plainly because the check can only see what was marked as
                played: silence from it is not proof of anything. */}
            Checked against the last {residency.setsConsidered} set(s) you marked as
            played at this venue. Nothing else is compared, so a set you never marked
            won&apos;t show up here.
          </p>
        </section>
      ) : null}

        {/* The other half of the same problem: measuring needs the files, this
            doesn't. Shown together and in this order because measuring is the
            better answer when it's available — it reads the actual audio, and it
            sends nothing anywhere. */}
        {canLookUpTitles && tracksWithoutBpm > 0 && lookupConfigured ? (
          <TitleLookup
            playlistId={id}
            missingCount={tracksWithoutBpm}
            locale={locale}
          />
        ) : null}

        {/* Offered only when there is something to gain: a set whose every track
            already carries a BPM has nothing to measure, and a panel that does
            nothing is a panel that teaches people to ignore panels. */}
        {canMeasureAudio && tracksWithoutBpm > 0 ? (
          <AudioEnrich
            playlistId={id}
            tracks={playlist.tracks.map((track, index) => ({
              id: track.id,
              artist: track.artist,
              name: track.name,
              position: index + 1,
              hasBpm: track.bpm !== null,
              sourceUri: track.source_uri,
            }))}
            locale={locale}
          />
        ) : null}

        {/* Sharing and the thread on it, next to each other: an owner who just
            invited someone is the owner most likely to want to read what they
            said. Not queried at all when the reader can't share — the thread is
            empty by construction in that case. */}
        {canShareSet ? (
          <div className="flex flex-col gap-4">
            <CollaboratorsPanel
              playlistId={id}
              collaborators={collaborators}
              locale={locale}
            />
            {collaborators.length > 0 || suggestions.length > 0 ? (
              <SuggestionThread
                playlistId={id}
                suggestions={suggestions}
                trackPositions={Object.fromEntries(
                  playlist.tracks.map((track, index) => [track.id, index + 1])
                )}
                canResolve
                locale={locale}
              />
            ) : null}
          </div>
        ) : null}

        <VersionHistory
          playlistId={playlist.id}
          versions={versionSummaries}
          entitled={canReadHistory}
          canMarkPlayed={can(billing.plan, billing.status, "planned_vs_played")}
          locale={locale}
        />

        {canSeeTransitions && playlist.genre ? (
          <TransitionList
            transitions={rateTransitions(
              resolveTrackEnergies(
                playlist.tracks,
                playlist.context,
                playlist.genre
              ).map((entry, index) => ({
                id: playlist.tracks[index].id,
                position: playlist.tracks[index].position,
                artist: playlist.tracks[index].artist,
                name: playlist.tracks[index].name,
                camelot: entry.camelot,
                energy: entry.score,
                bpm: playlist.tracks[index].bpm,
              })),
              playlist.genre
            )}
            locale={locale}
          />
        ) : null}

        <PlaylistWorkspace
          key={playlist.tracks.map((t) => `${t.id}:${t.position}`).join("|")}
          playlistId={playlist.id}
          genre={playlist.genre}
          context={playlist.context}
          targetShape={parseCurveShape(playlist.target_shape)}
          tracks={playlist.tracks}
          locale={locale}
          keyNotation={keyNotation}
        />
    </div>
  )
}
