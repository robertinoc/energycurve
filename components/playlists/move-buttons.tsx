"use client"

import { ArrowDown, ArrowUp } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { SiteLocale } from "@/lib/content/site-copy"

const COPY = DASHBOARD_COPY.trackTable

/**
 * Reordering with a finger. Dragging stays for a mouse; on a touch screen it
 * competes with scrolling, so each row gets one step up and one step down.
 */
export function MoveButtons({
  index,
  total,
  onMove,
  locale,
}: {
  index: number
  total: number
  onMove: (fromIndex: number, toIndex: number) => void
  locale: SiteLocale
}) {
  return (
    <span className="hidden shrink-0 items-center pointer-coarse:flex">
      {(
        [
          [-1, ArrowUp, COPY.moveUp],
          [1, ArrowDown, COPY.moveDown],
        ] as const
      ).map(([step, Icon, label]) => (
        <Button
          key={step}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label[locale]}
          disabled={index + step < 0 || index + step >= total}
          className="text-white/48"
          onClick={() => onMove(index, index + step)}
        >
          <Icon />
        </Button>
      ))}
    </span>
  )
}
