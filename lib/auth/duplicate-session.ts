/**
 * Devices that signed in before the session cookie was shared with subdomains
 * (06/10/2026) can hold two `wos-session` cookies: the old one for this host
 * only, and the current one. Only the current one is ever replaced or removed
 * by AuthKit, and Safari on iPhone sends the other one in a position where it
 * wins. The old one is expired here; the current one is not touched.
 */

export const TIDY_MARKER_COOKIE = "ec_session_tidy"

const sessionCookieName = () => process.env.WORKOS_COOKIE_NAME || "wos-session"

export function hasDuplicateSessionCookie(cookieHeader: string | null): boolean {
  const prefix = `${sessionCookieName()}=`

  return (
    (cookieHeader ?? "").split(";").filter((part) => part.trim().startsWith(prefix))
      .length > 1
  )
}

/**
 * Expires the host-only session cookie and nothing else: without a `Domain` it
 * cannot match the shared one.
 */
export function expireHostSessionSetCookie(secure: boolean): string {
  return `${sessionCookieName()}=; Max-Age=0; ${cookieFlags(secure)}`
}

const cookieFlags = (secure: boolean) =>
  `Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`

/**
 * The two cookies to write. Without a `Domain`, the first one can only match
 * the host-only cookie. The second stops a browser that kept it from being sent
 * round again for a minute.
 */
export function tidySessionSetCookies(secure: boolean): string[] {
  return [
    expireHostSessionSetCookie(secure),
    `${TIDY_MARKER_COOKIE}=1; Max-Age=60; ${cookieFlags(secure)}`,
  ]
}
