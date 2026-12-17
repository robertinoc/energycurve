/**
 * How somebody created their account, in the words the `signup` event uses.
 *
 * The password flows emit `method: "password"` themselves
 * (`lib/auth/password-auth.ts`, `lib/auth/email-verification.ts`). Everything
 * else arrives through the AuthKit callback, which hands over WorkOS's own
 * `authenticationMethod`. In practice that is Google, the only button on our
 * forms that goes there; but `/auth/signup` still opens WorkOS's hosted page,
 * where a password signup also comes back through the callback. So the method
 * is read from WorkOS, never assumed from the route.
 *
 * Until 17/12/2026 the callback emitted no `signup` at all, so every Google
 * signup was missing from the activation funnel.
 */

export type SignupMethod = "password" | "google" | "other" | "unknown"

/** WorkOS's `authenticationMethod` (e.g. "GoogleOAuth", "Password") → ours. */
export function signupMethodFromWorkOS(
  authenticationMethod: string | null | undefined
): SignupMethod {
  if (!authenticationMethod) return "unknown"
  if (authenticationMethod === "GoogleOAuth") return "google"
  if (authenticationMethod === "Password") return "password"

  return "other"
}
