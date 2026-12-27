"use server"

import { getSignInUrl, getWorkOS } from "@workos-inc/authkit-nextjs"

import { getSafeReturnTo } from "@/lib/auth/return-to"

interface GoogleAuthUrlOptions {
  requestUrl: string
  returnTo?: string | null
}

/**
 * The address that sends someone straight to Google.
 *
 * AuthKit starts the flow: it makes the PKCE pair, seals the state and sets the
 * verifier cookie, one per attempt, with the scope its callback expects. Its
 * public API has no way to name a provider, so the same flow is addressed to
 * Google instead of the hosted screen. Nothing of the cookie is copied here.
 *
 * Call it from a route handler: it sets a cookie.
 */
export async function getGoogleAuthorizationUrl({
  requestUrl,
  returnTo,
}: GoogleAuthUrlOptions) {
  const redirectUri =
    process.env.NEXT_PUBLIC_WORKOS_REDIRECT_URI ??
    new URL("/auth/callback", requestUrl).toString()

  const started = new URL(
    await getSignInUrl({ returnTo: getSafeReturnTo(returnTo), redirectUri })
  ).searchParams

  return getWorkOS().userManagement.getAuthorizationUrl({
    provider: "GoogleOAuth",
    clientId: process.env.WORKOS_CLIENT_ID!,
    redirectUri,
    state: started.get("state")!,
    codeChallenge: started.get("code_challenge")!,
    codeChallengeMethod: "S256",
    providerQueryParams: { prompt: "select_account" },
  })
}
