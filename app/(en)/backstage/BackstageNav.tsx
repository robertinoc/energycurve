"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const TABS = [
  { href: "/backstage", label: "Users" },
  { href: "/backstage/opportunities", label: "Opportunities" },
  { href: "/backstage/analytics", label: "Analytics" },
  { href: "/backstage/ai-usage", label: "AI usage" },
  { href: "/backstage/year-2026", label: "Year 2026" },
  { href: "/backstage/audio-spike", label: "Audio spike" },
] as const

export function BackstageNav() {
  const pathname = usePathname()

  return (
    <nav className="flex gap-1 overflow-x-auto">
      {TABS.map((tab) => {
        const active =
          tab.href === "/backstage"
            ? pathname === "/backstage"
            : pathname.startsWith(tab.href)

        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-bold transition-colors sm:px-4",
              active
                ? "border-ec-violet text-ec-text"
                : "border-transparent text-ec-text-dim hover:text-ec-text-muted"
            )}
          >
            {tab.label}
          </Link>
        )
      })}
    </nav>
  )
}
