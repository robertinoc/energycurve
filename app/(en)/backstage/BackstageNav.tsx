"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { snapshotYears } from "@/lib/backstage/snapshot-years"
import { cn } from "@/lib/utils"

interface NavEntry {
  href: string
  label: string
  children?: Array<{ href: string; label: string }>
}

/** Order and grouping are the common contract's (docs/backstage-contract.md). */
const SECTIONS: NavEntry[] = [
  {
    href: "/backstage",
    label: "Users",
    children: [
      { href: "/backstage/revenue", label: "Revenue" },
      { href: "/backstage/origin", label: "Origin" },
      { href: "/backstage/audience", label: "Audience" },
      { href: "/backstage/operations", label: "Operations" },
    ],
  },
  { href: "/backstage/opportunities", label: "Opportunities" },
  { href: "/backstage/analytics", label: "Analytics" },
  // Feedback goes here once there is a survey to show.
  {
    href: "/backstage/year",
    label: "Year",
    children: snapshotYears().map((year) => ({
      href: `/backstage/year/${year}`,
      label: String(year),
    })),
  },
]

const PRODUCT: NavEntry[] = [
  { href: "/backstage/ai-usage", label: "AI usage" },
  { href: "/backstage/audio-spike", label: "Audio spike" },
]

function isIn(pathname: string, entry: NavEntry): boolean {
  return (
    pathname === entry.href ||
    // «/backstage» is every page's prefix, so it only counts as itself.
    (entry.href !== "/backstage" && pathname.startsWith(`${entry.href}/`)) ||
    (entry.children?.some((child) => isIn(pathname, child)) ?? false)
  )
}

export function BackstageNav() {
  const pathname = usePathname()
  const nav = useRef<HTMLElement>(null)

  // On a phone the row scrolls sideways: bring the current page into sight.
  useEffect(() => {
    const row = nav.current
    const current = row?.querySelector<HTMLElement>("[aria-current]")

    if (row && current) {
      row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2
    }
  }, [pathname])

  const link = (entry: NavEntry, sub = false) => {
    const active = isIn(pathname, entry)
    // With a sub-item open, that one is the current page and not its parent.
    const current = active && !entry.children?.some((child) => isIn(pathname, child))

    return (
      <Link
        key={entry.href}
        href={entry.href}
        aria-current={current ? "page" : undefined}
        className={cn(
          "shrink-0 whitespace-nowrap rounded-lg px-3 font-bold transition-colors",
          sub ? "py-2 text-[13px] lg:ml-3 lg:py-1.5" : "py-2 text-sm",
          current
            ? "bg-ec-raised text-ec-text"
            : active
              ? "text-ec-text"
              : "text-ec-text-dim hover:text-ec-text-muted"
        )}
      >
        {entry.label}
      </Link>
    )
  }

  const item = (entry: NavEntry) => (
    <div key={entry.href} className="contents">
      {link(entry)}
      {entry.children ? (
        // On a phone, only the open section unfolds: the row stays short.
        <div className={cn(isIn(pathname, entry) ? "contents" : "hidden lg:contents")}>
          {entry.children.map((child) => link(child, true))}
        </div>
      ) : null}
    </div>
  )

  // One row that scrolls sideways on a phone, a column from `lg` up.
  return (
    <nav
      ref={nav}
      aria-label="Backstage"
      className="relative flex items-center gap-1 overflow-x-auto lg:flex-col lg:items-stretch"
    >
      {SECTIONS.map(item)}
      <p className="shrink-0 pl-3 font-mono text-[10.5px] uppercase tracking-wider text-ec-text-dim lg:pt-5 lg:pb-1">
        Product
      </p>
      {PRODUCT.map(item)}
    </nav>
  )
}
