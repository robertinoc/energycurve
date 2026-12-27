"use client"

import { useEffect, useState } from "react"

import { Input } from "@/components/ui/input"

const STORAGE_KEY = "ec.auth.email"

/**
 * The address survives a failed attempt: a phone keyboard is no place to type
 * it twice. Kept in this tab only, never in the URL or on the server.
 */
export function AuthEmailField({
  id,
  autoComplete,
  restore,
}: {
  id: string
  autoComplete: "username" | "email"
  /** Only after an error: a fresh visit starts empty. */
  restore: boolean
}) {
  const [value, setValue] = useState("")

  useEffect(() => {
    if (!restore) return

    try {
      const kept = window.sessionStorage.getItem(STORAGE_KEY)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read after hydration
      if (kept) setValue((typed) => typed || kept)
    } catch {
      // Storage can be blocked; the field just starts empty.
    }
  }, [restore])

  return (
    <Input
      id={id}
      name="email"
      type="email"
      required
      autoComplete={autoComplete}
      autoCapitalize="none"
      className="h-11 px-3.5"
      placeholder="you@example.com"
      value={value}
      onChange={(event) => {
        setValue(event.target.value)

        try {
          window.sessionStorage.setItem(STORAGE_KEY, event.target.value)
        } catch {
          // See above.
        }
      }}
    />
  )
}
