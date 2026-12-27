export const DEFAULT_RETURN_TO = "/dashboard"

export function getSafeReturnTo(
  rawValue: string | string[] | null | undefined
) {
  const value = Array.isArray(rawValue) ? rawValue[0] : rawValue

  if (!value) {
    return DEFAULT_RETURN_TO
  }

  // Judged the way a browser resolves it, not by how it starts.
  const base = "https://app.invalid"

  if (!value.startsWith("/") || new URL(value, base).origin !== base) {
    return DEFAULT_RETURN_TO
  }

  return value
}

export function buildReturnToHref(pathname: string, returnTo?: string) {
  const safeReturnTo = getSafeReturnTo(returnTo)
  const searchParams = new URLSearchParams({
    returnTo: safeReturnTo,
  })

  return `${pathname}?${searchParams.toString()}`
}
