import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

const status = vi.hoisted(() => ({ pending: false }))

vi.mock("react-dom", async (original) => ({
  ...(await original<object>()),
  useFormStatus: () => status,
}))

const { PasswordAuthPage } = await import("@/components/auth/password-auth-page")

const page = (mode: "login" | "signup") =>
  renderToStaticMarkup(
    createElement(PasswordAuthPage, {
      mode,
      returnTo: "/dashboard",
      locale: "es",
      action: async () => {},
    })
  )

const submit = (html: string) => /<button[^>]*type="submit"[^>]*>/.exec(html)![0]

describe("the sign-in form on a phone", () => {
  it("pairs with the saved password", () => {
    expect(page("login")).toMatch(/id="login-email"[^>]*autoComplete="username"/i)
  })

  it("can be sent while idle", () => {
    status.pending = false

    expect(submit(page("login"))).not.toContain("disabled=")
  })

  it.each([
    ["login", "Ingresando…"],
    ["signup", "Creando tu cuenta…"],
  ] as const)("says %s is working and takes one tap", (mode, label) => {
    status.pending = true
    const html = page(mode)

    expect(submit(html)).toContain("disabled=")
    expect(submit(html)).toContain('aria-busy="true"')
    expect(html).toContain(label)
  })
})
