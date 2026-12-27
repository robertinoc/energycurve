import { authkit, handleAuthkitHeaders } from "@workos-inc/authkit-nextjs"
import { NextResponse, type NextRequest } from "next/server"

import { APP_MODE_COOKIE, appModeFromCookie } from "@/lib/auth/app-mode"
import { resolveAuthRoute } from "@/lib/auth/auth-routing"
import {
  expireHostSessionSetCookie,
  hasDuplicateSessionCookie,
  TIDY_MARKER_COOKIE,
  tidySessionSetCookies,
} from "@/lib/auth/duplicate-session"
import { failureReason } from "@/lib/auth/failure-reason"
import {
  backstageEffectivePathname,
  isBackstageHostname,
  resolveMainOrigin,
} from "@/lib/backstage/hosts"
import { isWorkOSConfigured } from "@/lib/config/infrastructure-status"
import { logWorkOSRuntimeError } from "@/lib/auth/workos-runtime"
import { logWarn } from "@/lib/observability/logger"

/**
 * Redirect targets are app-relative paths. While on the backstage
 * subdomain they must resolve against the main origin (see hosts.ts).
 */
function buildRedirectUrl(
  target: string,
  request: NextRequest,
  onBackstageHost: boolean
) {
  if (onBackstageHost) {
    const mainOrigin = resolveMainOrigin()

    if (mainOrigin) {
      return new URL(target, mainOrigin)
    }
  }

  return new URL(target, request.url)
}

export default async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const workosConfigured = isWorkOSConfigured()
  const onBackstageHost = isBackstageHostname(request.nextUrl.hostname)
  // The proxy runs before the beforeFiles rewrites, so backstage-host
  // requests still carry the un-rewritten pathname ("/" instead of
  // "/backstage"). Route decisions must use the effective one.
  const routePathname = onBackstageHost
    ? backstageEffectivePathname(pathname)
    : pathname

  // The pre-auth resolution only exists for the not-configured setup state.
  // Running it with a real session pending (hasUser unknown) would redirect
  // authenticated /dashboard requests to /login and loop them back forever.
  if (!workosConfigured) {
    const setupRouteResolution = resolveAuthRoute({
      pathname: routePathname,
      search,
      workosConfigured: false,
      hasUser: false,
    })

    if (setupRouteResolution.type === "redirect") {
      return NextResponse.redirect(
        buildRedirectUrl(setupRouteResolution.target, request, onBackstageHost)
      )
    }

    return NextResponse.next()
  }

  let session: Awaited<ReturnType<typeof authkit>>["session"]
  let headers: Awaited<ReturnType<typeof authkit>>["headers"]

  // Before AuthKit reads anything: with two session cookies it may read the
  // stale one, fail to renew it and delete the good one.
  if (
    process.env.WORKOS_COOKIE_DOMAIN &&
    request.method === "GET" &&
    !request.cookies.has(TIDY_MARKER_COOKIE) &&
    hasDuplicateSessionCookie(request.headers.get("cookie"))
  ) {
    logWarn("auth.duplicate_session_cookie", {
      app: appModeFromCookie(request.cookies.get(APP_MODE_COOKIE)?.value),
    })

    const again = NextResponse.redirect(request.url)

    for (const cookie of tidySessionSetCookies(
      request.nextUrl.protocol === "https:"
    )) {
      again.headers.append("Set-Cookie", cookie)
    }

    return again
  }

  // A renewal that failed for the network keeps the session: say "try again"
  // instead of showing a bare sign-in form.
  let sessionKept = false
  let sessionOver = false

  try {
    const authResult = await authkit(request, {
      onSessionRefreshError: ({ error, isTransient }) => {
        sessionKept = isTransient
        sessionOver = !isTransient
        logWarn("auth.session_refresh_failed", {
          reason: failureReason(error),
          transient: isTransient,
          app: appModeFromCookie(request.cookies.get(APP_MODE_COOKIE)?.value),
        })
      },
    })
    session = authResult.session
    headers = authResult.headers
  } catch (error) {
    logWorkOSRuntimeError("Proxy auth check failed", error)
    const failureRouteResolution = resolveAuthRoute({
      pathname: routePathname,
      search,
      workosConfigured: true,
      hasUser: false,
      authCheckFailed: true,
    })

    if (failureRouteResolution.type === "redirect") {
      return NextResponse.redirect(
        buildRedirectUrl(
          failureRouteResolution.target,
          request,
          onBackstageHost
        )
      )
    }

    return NextResponse.next()
  }

  // AuthKit removes the shared cookie. A dead host-only one would otherwise
  // stay on the device and be tried again on every request.
  const answer = (response: NextResponse) => {
    if (sessionOver && process.env.WORKOS_COOKIE_DOMAIN) {
      response.headers.append(
        "Set-Cookie",
        expireHostSessionSetCookie(request.nextUrl.protocol === "https:")
      )
    }

    return response
  }

  const routeResolution = resolveAuthRoute({
    pathname: routePathname,
    search,
    workosConfigured: true,
    hasUser: Boolean(session.user),
  })

  if (routeResolution.type === "redirect") {
    const redirectUrl = buildRedirectUrl(
      routeResolution.target,
      request,
      onBackstageHost
    )

    if (sessionKept && redirectUrl.pathname === "/login") {
      redirectUrl.searchParams.set("error", "session_retry")
    }

    return answer(
      handleAuthkitHeaders(request, headers, {
        redirect: redirectUrl.toString(),
      })
    )
  }

  return answer(handleAuthkitHeaders(request, headers))
}

export const config = {
  // MUST stay a static literal: Next parses this at compile time and cannot
  // resolve an imported value (it fails the whole middleware, not just one
  // route). `tests/protected-routes.test.ts` reads these entries back out of
  // this file and checks that every handler calling withAuth() is covered —
  // forgetting one throws at runtime and reads as a 500 rather than a 401.
  matcher: [
    "/dashboard/:path*",
    "/backstage/:path*",
    "/api/backstage/:path*",
    // Session-gated app APIs: withAuth() inside a route handler requires the
    // request to have passed through the authkit middleware, or it throws
    // (500 for everyone, even logged-in users).
    "/api/playlists/:path*",
    // Billing: checkout and the portal act for the signed-in user. Listed
    // individually rather than as /api/billing/:path* on purpose — the webhook
    // must NOT be matched, since Stripe posts without a session and
    // authenticates by signature instead.
    "/api/billing/checkout",
    "/api/billing/portal",
    // Which plan the signed-in visitor is on, so /pricing can show "your
    // current plan" instead of a second purchase (2026-12-13 incident).
    "/api/billing/status",
    // "Download my data" reads the signed-in user's whole account, so it needs
    // the session the same way the billing routes do.
    "/api/account/:path*",
    // The first touch is written onto the signed-in profile (lote 20).
    "/api/attribution/first-touch",
    // The server's record of a signed-in person's analytics answer (0039).
    "/api/privacy/consent-record",
    // A sales wall's button counts the click for the signed-in profile before
    // it redirects to /pricing (docs/conversion-plan.md, step 3.1).
    "/api/sales-wall",
    "/login",
    "/signup",
    // Backstage subdomain: every request must run through authkit because
    // the /backstage pages and API routes read the session via withAuth().
    {
      source: "/:path*",
      has: [{ type: "host", value: "backstage.energycurve.app" }],
    },
  ],
}
