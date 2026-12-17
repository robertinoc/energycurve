/**
 * Reading Content-Security-Policy violation reports — finding S-04.
 *
 * The policy has been served in `Report-Only` since September, and the plan
 * that justifies the mode is "watch real traffic, then enforce". Until
 * 16/12/2026 the policy had no `report-uri` and no `report-to`, so every
 * violation was visible only in the console of the browser that caused it —
 * in nobody's console, in practice — and the plan was waiting on data nothing
 * collected.
 *
 * Browsers now post here. What this module decides is what survives from a
 * report, and the answer is: as little as tells us whether enforcing would
 * break something.
 *
 * - **The directive** (`script-src`, `img-src`…). The thing a policy edit acts on.
 * - **The blocked resource, reduced to its origin** (`https://cdn.example`) or
 *   to the keyword the browser uses for non-URLs (`inline`, `eval`, `data`…).
 *   A full blocked URL can carry a query string with anything in it.
 * - **The page, as a route shape** (`/c/:token`, `/dashboard/playlists/:id`).
 *   A real path carries ids, and the share links of `/c/[token]` carry a secret
 *   in the path itself — logging it would put a working share link in the logs.
 * - **The disposition** (`report` or `enforce`), so the day the header flips to
 *   enforcement the same events read as "this was blocked" without a code
 *   change here.
 *
 * Never the IP, the user agent, the referrer, the script sample or the line
 * number. None of them changes what the policy should say.
 *
 * Two report formats arrive, because browsers are mid-migration:
 * `report-uri` posts `{"csp-report": {...}}` with kebab-case keys, and the
 * Reporting API (`report-to`) posts an array of `{type, body}` with camelCase
 * keys. Both are read; anything else is ignored rather than guessed at.
 */

export interface CspViolation {
  directive: string
  blocked: string
  page: string
  disposition: "report" | "enforce" | "unknown"
}

/** A report body bigger than this is not a CSP report. */
export const CSP_REPORT_MAX_BYTES = 16 * 1024

/** One page load can produce several; a flood of them from one post is noise. */
export const CSP_REPORT_MAX_PER_REQUEST = 5

const EXTENSION_SCHEMES = /^(chrome|moz|safari-web|ms-browser)-extension:/i

const KEYWORD_BLOCKED = new Set([
  "inline",
  "eval",
  "data",
  "blob",
  "self",
  "wasm-eval",
  "trusted-types-policy",
  "trusted-types-sink",
])

function str(value: unknown): string {
  return typeof value === "string" ? value : ""
}

/** `script-src-elem 'self' …` → `script-src-elem`; anything odd → `unknown`. */
function directiveOf(raw: string): string {
  const first = raw.trim().split(/\s+/)[0]?.toLowerCase() ?? ""

  return /^[a-z-]{1,40}$/.test(first) ? first : "unknown"
}

/** A URL becomes its origin; a browser keyword stays a keyword; the rest is `other`. */
function blockedOf(raw: string): string {
  const value = raw.trim()

  if (KEYWORD_BLOCKED.has(value.toLowerCase())) {
    return value.toLowerCase()
  }

  try {
    const url = new URL(value)

    if (url.protocol === "http:" || url.protocol === "https:" || url.protocol === "wss:") {
      return url.origin
    }

    // `data:`, `blob:` and friends arrive as full URLs from some browsers.
    return url.protocol.replace(/:$/, "")
  } catch {
    return value === "" ? "none" : "other"
  }
}

/**
 * Ids in this app are uuids; share tokens only live under `/c/`, handled
 * apart. Long slugs (articles, guides) are kept: they name a page, not a person.
 */
const OPAQUE_SEGMENT = /^(?:[0-9a-f-]{20,}|\d+)$/i

/**
 * `https://energycurve.app/c/abc.def?x=1` → `/c/:token`.
 *
 * Every segment after `/c/` is the share token, whatever it looks like. Any
 * other segment that looks like an id (a uuid or a number) becomes `:id`. The query string and the fragment are dropped.
 */
export function routeShape(raw: string): string {
  let pathname: string

  try {
    pathname = new URL(raw).pathname
  } catch {
    return "unknown"
  }

  const segments = pathname.split("/").filter(Boolean)
  const shaped: string[] = []

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index]
    const previous = segments[index - 1]

    if (previous === "c" && index === 1) {
      shaped.push(":token")
      continue
    }

    shaped.push(OPAQUE_SEGMENT.test(segment) ? ":id" : segment.slice(0, 40))
  }

  return `/${shaped.join("/")}`
}

function dispositionOf(raw: string): CspViolation["disposition"] {
  return raw === "report" || raw === "enforce" ? raw : "unknown"
}

function isExtensionNoise(...values: string[]): boolean {
  return values.some((value) => EXTENSION_SCHEMES.test(value.trim()))
}

function fromLegacy(report: Record<string, unknown>): CspViolation | null {
  const blockedRaw = str(report["blocked-uri"])
  const sourceRaw = str(report["source-file"])

  if (isExtensionNoise(blockedRaw, sourceRaw)) {
    return null
  }

  return {
    directive: directiveOf(
      str(report["effective-directive"]) || str(report["violated-directive"])
    ),
    blocked: blockedOf(blockedRaw),
    page: routeShape(str(report["document-uri"])),
    disposition: dispositionOf(str(report.disposition)),
  }
}

function fromReportingApi(body: Record<string, unknown>): CspViolation | null {
  const blockedRaw = str(body.blockedURL)
  const sourceRaw = str(body.sourceFile)

  if (isExtensionNoise(blockedRaw, sourceRaw)) {
    return null
  }

  return {
    directive: directiveOf(str(body.effectiveDirective)),
    blocked: blockedOf(blockedRaw),
    page: routeShape(str(body.documentURL)),
    disposition: dispositionOf(str(body.disposition)),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/**
 * Whatever a browser posted, reduced to at most five violations worth logging.
 * Malformed input yields an empty list, never a throw.
 */
export function parseCspReports(payload: unknown): CspViolation[] {
  const found: CspViolation[] = []

  if (isRecord(payload) && isRecord(payload["csp-report"])) {
    const violation = fromLegacy(payload["csp-report"])

    if (violation) {
      found.push(violation)
    }
  } else if (Array.isArray(payload)) {
    for (const entry of payload) {
      if (found.length >= CSP_REPORT_MAX_PER_REQUEST) {
        break
      }

      if (!isRecord(entry) || entry.type !== "csp-violation" || !isRecord(entry.body)) {
        continue
      }

      const violation = fromReportingApi(entry.body)

      if (violation) {
        found.push(violation)
      }
    }
  }

  return found
}
