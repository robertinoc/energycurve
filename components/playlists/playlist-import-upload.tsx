"use client"

import { useActionState, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { CheckCircle2, TriangleAlert, UploadCloud, Loader2 } from "lucide-react"

import {
  importPlaylistAction,
} from "@/app/(en)/dashboard/playlists/actions"
import { initialPlaylistActionState } from "@/lib/playlists/action-state"
import { decodeUploadedText } from "@/lib/playlists/decode-upload"
import { assessImport, type ImportReadiness } from "@/lib/playlists/import-readiness"
import { AudioFilesImport } from "@/components/playlists/audio-files-import"
import { SplitProposal } from "@/components/playlists/split-proposal"
import { tooManyTracksMessage } from "@/lib/playlists/import-limit"
import { ManualCreatePanel } from "@/components/playlists/manual-create-panel"
import { PlaylistLimitWall } from "@/components/plans/playlist-limit-wall"
import { Button } from "@/components/ui/button"
import {
  TaxonomySelect,
  type TaxonomyCustomOption,
} from "@/components/playlists/taxonomy-select"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { CONTEXT_COPY, DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import { localizedPath } from "@/lib/content/locale-routing"
import type { SiteLocale } from "@/lib/content/site-copy"
import {
  clearStashedSet,
  readStashedSet,
  stashedSetAsText,
} from "@/lib/tools/stash"
import { DJ_IMPORT_ACCEPT, IMPORT_MAX_FILE_BYTES } from "@/lib/tools/upload-accept"
import { usePickerAccept } from "@/lib/tools/use-picker-accept"
import { useIsClient } from "@/lib/use-is-client"
import { cn } from "@/lib/utils"
import {
  GENRE_LABELS,
  SET_CONTEXTS,
  SUPPORTED_GENRES,
} from "@/lib/product/strategy"
import type { UserContext, UserGenre } from "@/types/domain"

const COPY = DASHBOARD_COPY.importUpload

/**
 * Copy for the hand-off from the free tool. Local to this file because it is
 * four strings used in exactly one place, and the alternative is a trip through
 * site-copy.ts for something no other surface says.
 */
const STASH_COPY = {
  title: {
    en: "The set you analysed on the free tool is still here",
    es: "El set que analizaste en la herramienta gratis sigue acá",
  },
  tracks: { en: "tracks", es: "temas" },
  lossy: {
    en: "Track names only — if it came from a Rekordbox or Traktor export, importing that file keeps the BPMs and keys.",
    es: "Sólo los nombres — si venía de un export de Rekordbox o Traktor, importar ese archivo conserva los BPM y las tonalidades.",
  },
  use: { en: "Use it", es: "Usarlo" },
  dismiss: { en: "Discard", es: "Descartar" },
} as const

export function contextCustomOptions(
  customs: UserContext[],
  locale: SiteLocale
): TaxonomyCustomOption[] {
  return customs.map((entry) => ({
    id: entry.id,
    name: entry.name,
    behavesLikeLabel: CONTEXT_COPY[entry.behaves_like][locale],
  }))
}

export function genreCustomOptions(
  customs: UserGenre[]
): TaxonomyCustomOption[] {
  return customs.map((entry) => ({
    id: entry.id,
    name: entry.name,
    behavesLikeLabel: GENRE_LABELS[entry.behaves_like] ?? entry.behaves_like,
  }))
}

export function PlaylistImportUpload({
  locale,
  customContexts,
  customGenres,
  canAnalyzeAudio,
  canSplitSets,
}: {
  locale: SiteLocale
  customContexts: UserContext[]
  customGenres: UserGenre[]
  /** PRO gate, resolved on the server and threaded down to the audio tab. */
  canAnalyzeAudio: boolean
  /** PRO gate for splitting a long list; FREE sees the split as a PRO wall. */
  canSplitSets: boolean
}) {
  const [state, formAction, isPending] = useActionState(
    importPlaylistAction,
    initialPlaylistActionState
  )
  const [mode, setMode] = useState<"dj" | "audio" | "manual">("dj")
  /**
   * A set analysed on the free tool before this account existed.
   *
   * Through `useIsClient` rather than an effect: localStorage does not exist on
   * the server, reading it in the render body would make the first paint
   * disagree with the server's, and setting state from an effect to work around
   * that is the cascading-render pattern the lint rule exists to stop.
   */
  const isClient = useIsClient()
  const [dismissed, setDismissed] = useState(false)
  const [prefill, setPrefill] = useState("")
  const stashed = useMemo(
    () => (isClient && !dismissed ? readStashedSet() : null),
    [isClient, dismissed]
  )
  const [fileName, setFileName] = useState<string | null>(null)
  /**
   * What the browser found in the file, decided by parsing it.
   *
   * "Ready to import" used to appear the moment a file had a name. The F1
   * audit (finding A3) walked a truncated XML, an empty export and a shopping
   * list through this form and got "Ready to import" for all three; the person
   * found out on submit, or found out nothing. Now the file is read here, with
   * the same readers the server uses, and readiness is earned by finding at
   * least one track. `null` is no file; "checking" is the read in flight.
   */
  const [readiness, setReadiness] = useState<ImportReadiness | "checking" | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const accept = usePickerAccept(DJ_IMPORT_ACCEPT)

  async function inspect(file: File | null | undefined) {
    if (!file) {
      setFileName(null)
      setReadiness(null)
      return
    }

    setFileName(file.name)

    if (file.size > IMPORT_MAX_FILE_BYTES) {
      setReadiness({ kind: "unrecognised" })
      return
    }

    setReadiness("checking")

    try {
      // Decode by BOM, exactly as the server does: Rekordbox' .txt export is
      // UTF-16, everything else UTF-8. One rulebook for both judges.
      setReadiness(assessImport(decodeUploadedText(await file.arrayBuffer())))
    } catch {
      setReadiness({ kind: "broken" })
    }
  }

  function acceptDroppedFile(files: FileList | null) {
    const file = files?.[0]

    if (!file || !fileInputRef.current) {
      return
    }

    // Native inputs can't be assigned a File directly; a DataTransfer can
    // carry it in so the regular form submit path stays untouched.
    const transfer = new DataTransfer()
    transfer.items.add(file)
    fileInputRef.current.files = transfer.files
    void inspect(file)
  }

  const ready = readiness !== null && readiness !== "checking" && readiness.kind === "ready"
  const refused =
    readiness !== null && readiness !== "checking" && readiness.kind !== "ready"
      ? readiness.kind
      : null

  const verdict =
    readiness === "checking"
      ? COPY.fileChecking[locale]
      : readiness === null
        ? null
        : readiness.kind === "ready"
          ? readiness.tracks === 1
            ? COPY.fileReadyOne[locale]
            : formatTemplate(COPY.fileReadyCount[locale], { count: readiness.tracks })
          : readiness.kind === "too_many"
            ? tooManyTracksMessage(readiness.tracks, locale)
            : readiness.kind === "empty"
            ? COPY.fileEmpty[locale]
            : readiness.kind === "unrecognised"
              ? COPY.fileUnrecognised[locale]
              : COPY.fileBroken[locale]

  return (
    <div className="rounded-[26px] bg-[linear-gradient(140deg,rgba(162,77,224,0.85),rgba(106,92,240,0.35)_40%,rgba(34,211,238,0.75))] p-px shadow-[0_30px_80px_rgba(0,0,0,0.45),0_0_60px_rgba(162,77,224,0.14)]">
      <div className="rounded-[25px] bg-[radial-gradient(120%_90%_at_85%_-10%,rgba(34,211,238,0.08),transparent_55%),radial-gradient(120%_90%_at_0%_0%,rgba(162,77,224,0.14),transparent_55%)] bg-ec-surface p-6 sm:p-7">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#7DE6F7]">
          {COPY.eyebrow[locale]}
        </p>
        <h2 className="mt-2 font-heading text-2xl font-bold text-white">
          {COPY.title[locale]}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-6 text-ec-text-muted">
          {mode === "audio"
            ? COPY.subtitleAudio[locale]
            : mode === "manual"
              ? COPY.subtitleManual[locale]
              : COPY.subtitle[locale]}
        </p>

        {stashed ? (
          <div className="mt-5 rounded-2xl border border-ec-cyan/25 bg-ec-cyan/[0.06] p-4">
            <p className="text-sm font-semibold text-white">
              {STASH_COPY.title[locale]}
            </p>
            <p className="mt-1 text-sm leading-6 text-ec-text-muted">
              {stashed.playlistName ? `“${stashed.playlistName}” — ` : ""}
              {stashed.tracks.length} {STASH_COPY.tracks[locale]}.{" "}
              {STASH_COPY.lossy[locale]}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPrefill(stashedSetAsText(stashed))
                  setMode("manual")
                  clearStashedSet()
                  setDismissed(true)
                }}
                className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/40"
              >
                {STASH_COPY.use[locale]}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearStashedSet()
                  setDismissed(true)
                }}
                className="rounded-full px-4 py-2 text-sm text-white/60 transition hover:text-white"
              >
                {STASH_COPY.dismiss[locale]}
              </button>
            </div>
          </div>
        ) : null}

        {/* The card hosts the three entry ways: a DJ-software export file,
            local audio files (tags read in the browser), or by hand (name +
            optional pasted tracklist). Same shell, one panel per tab. */}
        <div
          role="tablist"
          className="mt-5 inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1"
        >
          {(
            [
              { value: "dj", label: COPY.tabDjSoftware[locale] },
              { value: "audio", label: COPY.tabAudioFiles[locale] },
              { value: "manual", label: COPY.tabManual[locale] },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={mode === tab.value}
              onClick={() => setMode(tab.value)}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-[0.04em] transition-colors",
                mode === tab.value
                  ? "bg-white/12 text-white"
                  : "text-white/48 hover:text-white"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === "audio" ? (
          <div className="mt-5">
            <AudioFilesImport
              locale={locale}
              customContexts={customContexts}
              customGenres={customGenres}
              canAnalyzeAudio={canAnalyzeAudio}
            />
          </div>
        ) : null}

        {mode === "manual" ? (
          <div className="mt-5">
            <ManualCreatePanel
              key={prefill}
              locale={locale}
              customContexts={customContexts}
              customGenres={customGenres}
              initialText={prefill}
            />
          </div>
        ) : null}

        <form
          action={formAction}
          className={cn("mt-5 space-y-4", mode !== "dj" && "hidden")}
        >
          <label
            htmlFor="import-file"
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              acceptDroppedFile(event.dataTransfer.files)
            }}
            className={cn(
              "block cursor-pointer rounded-[18px] border-[1.5px] border-dashed bg-[radial-gradient(80%_120%_at_50%_0%,rgba(106,92,240,0.10),transparent_70%)] px-6 py-8 text-center transition-all",
              dragging
                ? "border-[#22D3EE] bg-[#22D3EE]/[0.06]"
                : "border-[#A24DE0]/50 bg-black/20 hover:-translate-y-px hover:border-[#22D3EE]/75"
            )}
          >
            <span
              aria-hidden
              className="ec-gradient-bg mx-auto mb-3.5 grid size-13 place-items-center rounded-2xl shadow-[0_8px_26px_rgba(106,92,240,0.45)]"
            >
              {refused ? (
                <TriangleAlert className="size-6 text-white" />
              ) : fileName ? (
                <CheckCircle2 className="size-6 text-white" />
              ) : (
                <UploadCloud className="size-6 text-white" />
              )}
            </span>

            {fileName ? (
              <>
                <span className="block truncate px-4 font-heading text-[16.5px] font-semibold text-white">
                  {fileName}
                </span>
                <span
                  role={refused ? "alert" : undefined}
                  className={cn(
                    "mt-1.5 block text-[12.5px]",
                    refused ? "text-ec-amber" : "text-ec-cyan"
                  )}
                >
                  {verdict}
                </span>
              </>
            ) : (
              <>
                <span className="block font-heading text-[16.5px] font-semibold text-white">
                  <span className="pointer-coarse:hidden">{COPY.dropzoneMain[locale]}</span>
                  <span className="hidden pointer-coarse:inline">{COPY.tapMain[locale]}</span>{" "}
                  <span className="ec-gradient-text underline decoration-[#22D3EE]/50 underline-offset-3">
                    {COPY.browse[locale]}
                  </span>
                </span>
                <span className="mt-1.5 block text-[12.5px] text-ec-text-dim">
                  {COPY.dropzoneHint[locale]}
                </span>
              </>
            )}

            <span className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="rounded-[20px] border border-[#A24DE0]/40 bg-[#A24DE0]/[0.12] px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#CDA2F1]">
                .xml · Rekordbox
              </span>
              <span className="rounded-[20px] border border-[#A24DE0]/40 bg-[#A24DE0]/[0.12] px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#CDA2F1]">
                .txt · Rekordbox
              </span>
              <span className="rounded-[20px] border border-[#5EEAD4]/40 bg-[#5EEAD4]/[0.1] px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#8CF3E2]">
                .m3u8 · Music apps
              </span>
              <span className="rounded-[20px] border border-[#22D3EE]/40 bg-[#22D3EE]/[0.1] px-2.5 py-1 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#7DE6F7]">
                .nml · Traktor
              </span>
            </span>
          </label>
          <input
            ref={fileInputRef}
            id="import-file"
            name="file"
            type="file"
            accept={accept}
            required
            className="sr-only"
            onChange={(event) =>
              void inspect(event.target.files?.[0])
            }
          />

          {/* Only for a list that plays clearly past an hour; otherwise the
              form is exactly what it was. Keyed by file so a new file starts
              from "keep one set" again. */}
          {readiness !== null && readiness !== "checking" && readiness.kind === "ready" && readiness.split ? (
            <SplitProposal
              key={fileName ?? ""}
              proposal={readiness.split}
              trackCount={readiness.tracks}
              locale={locale}
              locked={!canSplitSets}
            />
          ) : null}

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-[14px] border border-ec-border bg-white/[0.02] px-3.5 py-2.5">
            <span className="mr-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-ec-text-dim">
              {COPY.readsLabel[locale]}
            </span>
            {[
              { label: "BPM", energy: false },
              { label: COPY.readKey[locale], energy: false },
              { label: COPY.readGenres[locale], energy: false },
              { label: COPY.readEnergy[locale], energy: true },
            ].map((item) => (
              <span
                key={item.label}
                className="inline-flex items-center gap-1.5 text-[12.5px] text-ec-text-muted"
              >
                <span
                  className={cn(
                    "size-[5px] rounded-full",
                    item.energy ? "bg-ec-violet" : "bg-ec-cyan"
                  )}
                />
                {item.label}
              </span>
            ))}
            <Link
              href={localizedPath("/energy-tags", locale)}
              target="_blank"
              className="ml-auto text-[11.5px] text-ec-text-dim underline decoration-white/20 underline-offset-2 transition hover:text-white"
            >
              {COPY.readEnergyHelp[locale]} →
            </Link>
          </div>

          {/* Before the upload, not after. Someone who exports an M3U8 and then
              finds four empty columns concludes the reader is broken — which is
              exactly what happened to the alpha user who reported it. */}
          <p className="text-[11.5px] leading-5 text-ec-text-dim">
            {COPY.m3u8Heads[locale]}{" "}
            <Link
              href={localizedPath("/import-formats", locale)}
              target="_blank"
              className="underline decoration-white/20 underline-offset-2 transition hover:text-white"
            >
              {COPY.formatsHelp[locale]} →
            </Link>
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label
                htmlFor="import-context"
                className="block font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-ec-text-dim"
              >
                {COPY.setContext[locale]}
              </label>
              <TaxonomySelect
                id="import-context"
                name="context"
                kind="context"
                locale={locale}
                defaultValue="main"
                baseOptions={SET_CONTEXTS.map((context) => ({
                  value: context,
                  label: CONTEXT_COPY[context][locale],
                }))}
                customs={contextCustomOptions(customContexts, locale)}
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="import-genre"
                className="block font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-ec-text-dim"
              >
                {COPY.genre[locale]}
              </label>
              <TaxonomySelect
                id="import-genre"
                name="genre"
                kind="genre"
                locale={locale}
                defaultValue=""
                leadingOption={{
                  value: "",
                  label: COPY.autoDetect[locale],
                  badge: COPY.recommended[locale],
                }}
                baseOptions={SUPPORTED_GENRES.map((genre) => ({
                  value: genre,
                  label: GENRE_LABELS[genre],
                }))}
                customs={genreCustomOptions(customGenres)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            {/* Off until the file has been read and has tracks in it. A submit
                that can only fail is the thing this form used to offer. */}
            <Button type="submit" size="lg" disabled={isPending || !ready}>
              {isPending ? (
                <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
              ) : null}
              {isPending ? COPY.importing[locale] : COPY.importCta[locale]}
            </Button>
            <span className="text-[12.5px] text-ec-text-dim">
              {COPY.ctaHint[locale]}
            </span>
            {!state.ok && state.message && state.wall === "playlist_limit" ? (
              <PlaylistLimitWall title={state.message} locale={locale} className="w-full" />
            ) : !state.ok && state.message ? (
              <p className="w-full text-sm text-ec-error">{state.message}</p>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  )
}
