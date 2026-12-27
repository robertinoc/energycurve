/**
 * A short code for a sign-in failure, safe to log: the provider's error code,
 * its status or the error's name. Never the message, which can quote what was
 * sent.
 */
export function failureReason(error: unknown): string {
  const { code, error: oauth, status, name } = (error ?? {}) as {
    code?: unknown
    error?: unknown
    status?: unknown
    name?: unknown
  }

  for (const value of [code, oauth, status, name]) {
    if (typeof value === "string" && /^[\w.-]{1,60}$/.test(value)) return value
    if (typeof value === "number") return String(value)
  }

  return "unknown"
}
