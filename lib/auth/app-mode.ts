/**
 * Whether this device runs the installed app. The server can't see it: a
 * request from the home screen looks like one from the browser. The value is
 * the same for everyone and identifies nobody.
 */
export const APP_MODE_COOKIE = "ec_app"

export type AppMode = "pwa" | "browser"

export function appModeFromCookie(value: string | undefined): AppMode {
  return value === "1" ? "pwa" : "browser"
}
