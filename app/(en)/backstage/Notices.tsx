"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { AlertTriangle } from "lucide-react"

import {
  HIDDEN_NOTICES_COOKIE,
  hide,
  isHidden,
  prune,
  serializeHidden,
  type HiddenEntry,
} from "@/lib/backstage/hidden-notices"
import { toNotices, type HealthProblem } from "@/lib/backstage/section-summaries"

import { MessageModal } from "./UsersTable"

interface NoticesState {
  visible: HealthProblem[]
  hiddenCount: number
  hideKeys: (keys: string[], snooze: boolean) => void
  showAll: () => void
}

const NoticesContext = createContext<NoticesState | null>(null)

function save(entries: HiddenEntry[]) {
  const secure = window.location.protocol === "https:" ? "; Secure" : ""

  document.cookie = `${HIDDEN_NOTICES_COOKIE}=${serializeHidden(entries)}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
}

/**
 * Shared by the line above the cards and the «hidden» count beside them. The
 * entries and the clock come from the server, so the first paint already leaves
 * out what was hidden.
 */
export function NoticesProvider({
  problems,
  hidden,
  now,
  unread,
  children,
}: {
  problems: HealthProblem[]
  hidden: HiddenEntry[]
  now: number
  /** Key prefixes whose source couldn't be read this time. */
  unread: string[]
  children: React.ReactNode
}) {
  const [entries, setEntries] = useState(hidden)

  // Forget what is over: fixed problems and expired snoozes.
  useEffect(() => {
    const kept = prune(
      hidden,
      problems.map((problem) => problem.key),
      unread,
      now
    )

    if (kept.length !== hidden.length) save(kept)
  }, [problems, hidden, unread, now])

  function update(next: HiddenEntry[]) {
    save(next)
    setEntries(next)
  }

  const visible = problems.filter((problem) => !isHidden(problem.key, entries, now))

  return (
    <NoticesContext.Provider
      value={{
        visible,
        hiddenCount: problems.length - visible.length,
        hideKeys: (keys, snooze) => update(hide(entries, keys, snooze, Date.now())),
        showAll: () => update([]),
      }}
    >
      {children}
    </NoticesContext.Provider>
  )
}

const action = "shrink-0 text-[12px] text-ec-text-muted underline-offset-2 hover:text-ec-text hover:underline"

/** One line above the cards, only when something needs a person. */
export function HealthLine() {
  const { visible, hideKeys } = useContext(NoticesContext)!
  const [writing, setWriting] = useState<HealthProblem["account"] | null>(null)
  const notices = toNotices(visible)

  return (
    <>
      {notices.length > 0 ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-ec-amber/35 bg-ec-amber/[0.07] px-4 py-2.5 text-[13px] lg:flex-nowrap"
        >
          <AlertTriangle className="size-4 shrink-0 text-ec-amber" aria-hidden />
          {notices.map((notice) => (
            <span
              key={notice.keys.join()}
              className="flex min-w-0 flex-wrap items-center gap-x-2.5 lg:flex-nowrap"
            >
              {/* A plain anchor on purpose: it fires `hashchange`, which opens the section. */}
              <a
                href={`#${notice.section}`}
                title={notice.text}
                className="min-w-0 font-bold break-all text-ec-amber hover:underline lg:truncate"
              >
                {notice.text}
              </a>
              {notice.account?.stripeUrl ? (
                <a
                  href={notice.account.stripeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={action}
                >
                  View in Stripe
                </a>
              ) : null}
              {notice.account ? (
                <button type="button" className={action} onClick={() => setWriting(notice.account)}>
                  Write
                </button>
              ) : null}
              <button
                type="button"
                aria-label={`${notice.snooze ? "Hide for 24 h" : "Hide"}: ${notice.text}`}
                onClick={() => hideKeys(notice.keys, notice.snooze)}
                className="shrink-0 rounded-full border border-ec-border px-2 py-0.5 text-[11.5px] text-ec-text-muted hover:text-ec-text"
              >
                {notice.snooze ? "Hide for 24 h" : "Hide"}
              </button>
            </span>
          ))}
        </div>
      ) : null}
      {/* Outside the line, so hiding the notice doesn't close a half-written mail. */}
      {writing ? (
        <MessageModal user={writing} template="payment_issue" onClose={() => setWriting(null)} />
      ) : null}
    </>
  )
}

/** «1 hidden notice · Show», or nothing. */
export function HiddenNotices() {
  const { hiddenCount, showAll } = useContext(NoticesContext)!

  if (hiddenCount === 0) return null

  return (
    <p className="text-[12px] leading-5 text-ec-text-dim">
      {hiddenCount} hidden {hiddenCount === 1 ? "notice" : "notices"} ·{" "}
      <button type="button" onClick={showAll} className="text-ec-cyan hover:underline">
        Show
      </button>
    </p>
  )
}
