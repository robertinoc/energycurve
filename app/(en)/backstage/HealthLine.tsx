import { AlertTriangle } from "lucide-react"

import type { HealthNotice } from "@/lib/backstage/section-summaries"

/** One line above the cards, only when something needs a person. */
export function HealthLine({ notices }: { notices: HealthNotice[] }) {
  if (notices.length === 0) return null

  return (
    <p
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-ec-amber/35 bg-ec-amber/[0.07] px-4 py-2.5 text-[13px] text-ec-amber"
    >
      <AlertTriangle className="size-4 shrink-0" aria-hidden />
      {notices.map((notice) => (
        // A plain anchor on purpose: it fires `hashchange`, which opens the section.
        <a key={notice.text} href={`#${notice.section}`} className="font-bold hover:underline">
          {notice.text}
        </a>
      ))}
    </p>
  )
}
