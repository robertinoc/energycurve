import Link from "next/link"

import { resolveMainOrigin } from "@/lib/backstage/hosts"

import { EnergyCurveLogo } from "@/components/brand/energycurve-logo"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import { BackstageNav } from "./BackstageNav"

interface BackstageShellProps {
  email: string
  logoutAction: () => Promise<void>
  children: React.ReactNode
}

export function BackstageShell({
  email,
  logoutAction,
  children,
}: BackstageShellProps) {
  return (
    <div className="min-h-screen bg-ec-bg text-ec-text">
      <header className="sticky top-0 z-20 border-b border-ec-border bg-ec-bg/85 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <EnergyCurveLogo tone="light" size="sm" kind="horizontal" />
            <Badge variant="peak">Backstage</Badge>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-ec-text-dim sm:inline">
              {email}
            </span>
            {/* Absolute on purpose: on backstage.energycurve.app a relative
                /dashboard gets rewritten to /backstage/dashboard (404). */}
            <Link
              href={`${resolveMainOrigin() ?? ""}/dashboard`}
              className="text-xs font-bold text-ec-cyan hover:underline"
            >
              Open app
            </Link>
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="xs">
                Log out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <div className="lg:flex lg:items-start">
        <aside className="border-b border-ec-border px-4 py-2 sm:px-6 lg:sticky lg:top-[4.25rem] lg:w-52 lg:shrink-0 lg:border-b-0 lg:px-3 lg:py-6">
          <BackstageNav />
        </aside>
        {/* min-w-0 so a wide table scrolls inside itself, not the page. */}
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:border-l lg:border-ec-border">{children}</main>
      </div>
    </div>
  )
}
