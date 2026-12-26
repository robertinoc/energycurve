"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

/** Order and grouping are the common contract's (docs/backstage-contract.md). */
const SECTIONS = [
  { href: "/backstage", label: "Users" },
  { href: "/backstage/opportunities", label: "Opportunities" },
  { href: "/backstage/analytics", label: "Analytics" },
  // Feedback goes here once there is a survey to show.
  { href: "/backstage/year-2026", label: "Year" },
] as const

const PRODUCT = [
  { href: "/backstage/ai-usage", label: "AI usage" },
  { href: "/backstage/audio-spike", label: "Audio spike" },
] as const

export function BackstageNav() {
  const pathname = usePathname()

  const item = (entry: { href: string; label: string }) => {
    const active =
      entry.href === "/backstage"
        ? pathname === "/backstage"
        : pathname.startsWith(entry.href)

    return (
      <Link
        key={entry.href}
        href={entry.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-bold transition-colors",
          active
            ? "bg-ec-raised text-ec-text"
            : "text-ec-text-dim hover:text-ec-text-muted"
        )}
      >
        {entry.label}
      </Link>
    )
  }

  // One row that scrolls sideways on a phone, a column from `lg` up.
  return (
    <nav aria-label="Backstage" className="flex items-center gap-1 overflow-x-auto lg:flex-col lg:items-stretch">
      {SECTIONS.map(item)}
      <p className="shrink-0 pl-3 font-mono text-[10.5px] uppercase tracking-wider text-ec-text-dim lg:pt-5 lg:pb-1">
        Product
      </p>
      {PRODUCT.map(item)}
    </nav>
  )
}
