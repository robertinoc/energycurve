import { buildReturnToHref, DEFAULT_RETURN_TO, getSafeReturnTo } from "./return-to"

interface ResolveAuthRouteOptions {
  pathname: string
  search?: string
  workosConfigured: boolean
  hasUser: boolean
  authCheckFailed?: boolean
}

const PROTECTED_PREFIXES = ["/dashboard", "/backstage"] as const

function isProtectedPath(pathname: string) {
  return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function isSignInPage(path: string) {
  return path === "/login" || path === "/signup"
}

/**
 * Where someone already signed in goes from a sign-in page: back to the part of
 * the app they asked for, or to the dashboard. Only the two signed-in areas, so
 * it can neither loop nor leave the app.
 */
export function signedInTarget(returnTo: string | string[] | null | undefined) {
  const target = getSafeReturnTo(returnTo)

  return PROTECTED_PREFIXES.some((prefix) =>
    new RegExp(`^${prefix}([/?#]|$)`).test(target)
  )
    ? target
    : DEFAULT_RETURN_TO
}

export function resolveAuthRoute({
  pathname,
  search = "",
  workosConfigured,
  hasUser,
  authCheckFailed = false,
}: ResolveAuthRouteOptions) {
  if (!workosConfigured) {
    if (isProtectedPath(pathname)) {
      return {
        type: "redirect" as const,
        target: "/login?error=setup",
      }
    }

    return {
      type: "allow" as const,
    }
  }

  if (authCheckFailed) {
    if (isProtectedPath(pathname)) {
      return {
        type: "redirect" as const,
        target: "/login?error=config",
      }
    }

    return {
      type: "allow" as const,
    }
  }

  if (isProtectedPath(pathname) && !hasUser) {
    return {
      type: "redirect" as const,
      target: buildReturnToHref("/login", `${pathname}${search}`),
    }
  }

  if (isSignInPage(pathname) && hasUser) {
    return {
      type: "redirect" as const,
      target: signedInTarget(new URLSearchParams(search).get("returnTo")),
    }
  }

  return {
    type: "allow" as const,
  }
}
