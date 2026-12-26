import type { Metadata } from "next"

import { AuthProvider } from "@/components/providers/auth-provider"
import { signOutAndReturnTo } from "@/lib/auth/sign-out"
import { requireBackstageSession } from "@/lib/backstage/guard"

import { BackstageShell } from "./BackstageShell"

export const metadata: Metadata = {
  title: {
    default: "Backstage · EnergyCurve",
    template: "%s · Backstage",
  },
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

async function logoutAction() {
  "use server"

  await signOutAndReturnTo("/", "Backstage logout failed")
}

export default async function BackstageLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // For the shell, not for the pages: a layout doesn't stop its page from
  // running. Every page.tsx here calls the guard itself, before anything else
  // (tests/backstage-page-guards.test.ts).
  const session = await requireBackstageSession()

  // AuthProvider mounts here rather than in the root layout — it needs a
  // proxy.ts-matched route, and both /backstage/:path* and the backstage
  // subdomain are matched.
  return (
    <AuthProvider>
      <BackstageShell email={session.email} logoutAction={logoutAction}>
        {children}
      </BackstageShell>
    </AuthProvider>
  )
}
