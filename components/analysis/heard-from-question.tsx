"use client"

import { useEffect, useRef, useState } from "react"

import {
  answerHeardFromAction,
  claimHeardFromAction,
} from "@/app/(en)/dashboard/playlists/actions"
import type { SiteLocale } from "@/lib/content/site-copy"
import { HEARD_FROM_COPY, HEARD_FROM_LABELS, HEARD_FROM_OPTIONS } from "@/lib/product/heard-from"

/**
 * One optional question, once per account. It counts as seen when it mounts,
 * not when the server renders the page, so a prefetch asks nobody.
 *
 * Always rendered by the page: what decides is the state here, so a later
 * refresh (now with `eligible` false) doesn't take it off the screen.
 */
export function HeardFromQuestion({ eligible, locale }: { eligible: boolean; locale: SiteLocale }) {
  const [state, setState] = useState<"hidden" | "asking" | "thanks">("hidden")
  const claimed = useRef(false)

  useEffect(() => {
    if (!eligible || claimed.current) return
    claimed.current = true
    claimHeardFromAction()
      .then((mine) => mine && setState("asking"))
      .catch(() => {})
  }, [eligible])

  if (state === "hidden") return null

  if (state === "thanks") {
    return (
      <p role="status" className="text-[13px] text-ec-text-muted">
        {HEARD_FROM_COPY.thanks[locale]}
      </p>
    )
  }

  const answer = (option: string) => {
    setState("thanks")
    answerHeardFromAction(option).catch(() => {})
  }

  return (
    <section
      aria-labelledby="heard-from-question"
      className="space-y-3 rounded-2xl border border-ec-border bg-ec-surface p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="heard-from-question" className="text-sm font-semibold text-ec-text">
          {HEARD_FROM_COPY.question[locale]}
        </h2>
        <button
          type="button"
          onClick={() => setState("hidden")}
          className="text-[12px] text-ec-text-dim underline underline-offset-2 hover:text-ec-text"
        >
          {HEARD_FROM_COPY.skip[locale]}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {HEARD_FROM_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => answer(option)}
            className="rounded-full border border-ec-border-strong px-3 py-1.5 text-[13px] text-ec-text-muted hover:border-ec-violet hover:text-ec-text"
          >
            {HEARD_FROM_LABELS[option][locale]}
          </button>
        ))}
      </div>
      <p className="text-[11.5px] text-ec-text-dim">{HEARD_FROM_COPY.optional[locale]}</p>
    </section>
  )
}
