"use client"

import { useEffect } from "react"

import { APP_MODE_COOKIE } from "@/lib/auth/app-mode"

/** Marks the installed app, so a sign-in failure can say where it happened. */
export function AppModeMarker() {
  useEffect(() => {
    const installed =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as { standalone?: boolean }).standalone === true

    if (installed) {
      const secure = window.location.protocol === "https:" ? "; Secure" : ""
      document.cookie = `${APP_MODE_COOKIE}=1; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
    }
  }, [])

  return null
}
