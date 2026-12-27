"use client"

import { useRef, useState, useTransition } from "react"
import { X } from "lucide-react"

import { saveEnergiesAction } from "@/app/(en)/dashboard/playlists/actions"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatTemplate } from "@/lib/content/analysis-copy"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { parseEnergyInput } from "@/lib/playlists/energy-bulk"
import type { Track } from "@/types/domain"

const COPY = DASHBOARD_COPY.trackTable

/**
 * One row and one field per track, saved together. A list rather than the
 * table, so it fits a phone without scrolling sideways.
 */
export function EnergyBulkEditor({
  playlistId,
  tracks,
  estimates,
  onClose,
  locale,
}: {
  playlistId: string
  tracks: Track[]
  estimates: number[]
  onClose: () => void
  locale: SiteLocale
}) {
  // What was typed, by track; absent means untouched and is not sent.
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()
  const inputs = useRef<Array<HTMLInputElement | null>>([])
  const save = useRef<HTMLButtonElement>(null)

  const stored = (track: Track) =>
    track.energy_score === null ? "" : String(track.energy_score)

  const entries = tracks.flatMap((track) => {
    const value = typed[track.id]

    return value !== undefined && parseEnergyInput(value) !== parseEnergyInput(stored(track))
      ? [{ trackId: track.id, value }]
      : []
  })

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError(null)

    if (entries.length === 0) {
      onClose()
      return
    }

    startSaving(async () => {
      const result = await saveEnergiesAction(playlistId, entries)

      // In a transition again, after the await: the form then closes together
      // with the new values, never a moment before them.
      if (result.ok) startSaving(onClose)
      else setError(result.message)
    })
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="px-4 pt-3 text-[11.5px] leading-5 text-white/56">{COPY.bulkIntro[locale]}</p>
      <ol className="divide-y divide-white/[0.06]">
        {tracks.map((track, index) => {
          const value = typed[track.id] ?? stored(track)
          const label = `${index + 1}. ${track.name}`
          const invalid = parseEnergyInput(value) === undefined

          return (
            <li key={track.id} className="flex items-center gap-2 px-4 py-2 sm:gap-4">
              <span className="w-6 shrink-0 text-right font-mono text-[11px] text-white/40">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] text-white/85">{track.name}</span>
                <span className="block truncate text-[11px] text-white/44">{track.artist}</span>
              </span>
              <span className="shrink-0 text-[11px] italic text-white/44">
                {formatTemplate(COPY.bulkEstimated[locale], { value: estimates[index] ?? "" })}
              </span>
              <Input
                ref={(node) => {
                  inputs.current[index] = node
                }}
                value={value}
                onChange={(e) => setTyped((all) => ({ ...all, [track.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return

                  e.preventDefault()
                  ;(inputs.current[index + 1] ?? save.current)?.focus()
                }}
                inputMode="decimal"
                enterKeyHint={index === tracks.length - 1 ? "done" : "next"}
                autoComplete="off"
                autoFocus={index === 0}
                aria-label={formatTemplate(COPY.bulkInputLabel[locale], { track: label })}
                aria-invalid={invalid}
                className="h-9 w-16 shrink-0 border-white/12 text-center text-white aria-invalid:border-ec-error"
              />
              {/* Out of the Tab order: Tab goes from field to field. */}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setTyped((all) => ({ ...all, [track.id]: "" }))}
                aria-label={formatTemplate(COPY.bulkClear[locale], { track: label })}
                className={`shrink-0 rounded p-1 text-white/40 hover:text-white ${value ? "" : "invisible"}`}
              >
                <X aria-hidden className="size-3.5" />
              </button>
            </li>
          )
        })}
      </ol>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-2 border-t border-white/12 bg-[#0C0917] px-4 py-3">
        <Button ref={save} type="submit" size="sm" disabled={saving}>
          {saving ? COPY.saving[locale] : COPY.bulkSave[locale]}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="text-white/56" onClick={onClose}>
          {COPY.cancel[locale]}
        </Button>
        {error ? (
          <p role="alert" className="basis-full text-[12px] leading-5 text-ec-error">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  )
}
