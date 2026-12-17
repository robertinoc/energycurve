import { createElement, type ComponentProps } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

import { SessionEmail } from "@/components/dashboard/session-email"
import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import { supportedLocales } from "@/lib/content/site-copy"

/**
 * Lote 16/12, tarea 6: on a phone and in the installed PWA the sidebar is a
 * closed drawer, so the signed-in email was only visible after opening the
 * menu. The shell now renders it under the mobile top bar.
 */

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}))
vi.mock("@/app/(en)/dashboard/locale-actions", () => ({
  rememberLocaleAction: vi.fn(),
}))

const { DashboardShell } = await import("@/components/dashboard/dashboard-shell")

const LONG_EMAIL =
  "someone.with.a.really.long.address+energycurve-tests@a-very-long-domain-name.example.com"

describe("the session email line", () => {
  for (const locale of supportedLocales) {
    it(`says which account is signed in (${locale})`, () => {
      const html = renderToStaticMarkup(
        createElement(SessionEmail, { email: "dj@example.com", locale })
      )

      expect(html).toContain(DASHBOARD_COPY.sessionEmail.signedInAs[locale])
      expect(html).toContain(">dj@example.com<")
    })
  }

  it("has an English and a Spanish label, and they differ", () => {
    const { en, es } = DASHBOARD_COPY.sessionEmail.signedInAs
    expect(en.trim()).not.toBe("")
    expect(es.trim()).not.toBe("")
    expect(en).not.toBe(es)
  })

  it("truncates a long address on screen but keeps it whole in the DOM and in title", () => {
    const html = renderToStaticMarkup(
      createElement(SessionEmail, { email: LONG_EMAIL, locale: "en" })
    )

    // The email span carries the ellipsis; min-w-0 is what lets a flex child
    // shrink below its content width, without it `truncate` never kicks in.
    expect(html).toMatch(/<span class="[^"]*\bmin-w-0\b[^"]*\btruncate\b[^"]*">/)
    expect(html).toContain(`>${LONG_EMAIL}<`)
    expect(html).toContain(`title="Signed in as ${LONG_EMAIL}"`)
  })

  it("escapes the address instead of injecting it", () => {
    const html = renderToStaticMarkup(
      createElement(SessionEmail, { email: '"x"<b>@example.com', locale: "en" })
    )

    expect(html).not.toContain("<b>")
    expect(html).toContain("&lt;b&gt;")
  })
})

describe("the dashboard shell on mobile", () => {
  type ShellProps = ComponentProps<typeof DashboardShell>

  function renderShell(email: string) {
    const props: Omit<ShellProps, "children"> = {
      displayName: "DJ",
      email,
      playlists: [],
      locale: "es",
      logoutAction: async () => {},
    }

    // children travel as createElement's third argument; the cast only tells
    // the overload that the props object is complete without them.
    return renderToStaticMarkup(
      createElement(DashboardShell, props as ShellProps, createElement("p", null, "page"))
    )
  }

  it("shows the email under the top bar without opening the drawer", () => {
    const html = renderShell("dj@example.com")

    // The drawer is closed on first render, so the only places the email can
    // be are the desktop sidebar (hidden on mobile) and the new line.
    const line = html.match(/<p data-session-email=""[^>]*class="([^"]*)"[^>]*>/)
    expect(line).not.toBeNull()
    expect(line![1]).toContain("lg:hidden")
    expect(html).toContain(DASHBOARD_COPY.sessionEmail.signedInAs.es)

    // It sits right after the mobile top bar, before the page content.
    const lineAt = html.indexOf("data-session-email")
    const menuAt = html.indexOf(`aria-label="${DASHBOARD_COPY.shell.openMenu.es}"`)
    const pageAt = html.indexOf(">page<")
    expect(menuAt).toBeGreaterThan(-1)
    expect(lineAt).toBeGreaterThan(menuAt)
    expect(lineAt).toBeLessThan(pageAt)
  })

  it("keeps the full address in title in the desktop sidebar too", () => {
    const html = renderShell(LONG_EMAIL)

    expect(html).toContain(`title="${LONG_EMAIL}"`)
  })
})
