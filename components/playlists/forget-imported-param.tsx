"use client"

import { useEffect } from "react"

/**
 * Drops `?imported=1` from the address once the page is up, so a reload is an
 * analysis somebody asked for: no summary again, and no `auto` on its events.
 * `history.replaceState` doesn't re-request the page, so what is on screen
 * stays.
 */
export function ForgetImportedParam() {
  useEffect(() => {
    window.history.replaceState(null, "", window.location.pathname)
  }, [])

  return null
}
