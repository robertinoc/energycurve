import { NextResponse } from "next/server"

import {
  CSP_REPORT_MAX_BYTES,
  parseCspReports,
} from "@/lib/http/csp-report"
import { logWarn } from "@/lib/observability/logger"

export const dynamic = "force-dynamic"

/**
 * Where browsers send Content-Security-Policy violations (finding S-04).
 *
 * Public and unauthenticated, because the browser posting the report has no
 * reason to carry a session and a report from a signed-out visitor is just as
 * useful. Deliberately outside the `proxy.ts` matcher for the same reason.
 *
 * What it does with a report: reduce it to directive, blocked origin, route
 * shape and disposition (`lib/http/csp-report.ts` says why only those), and log
 * each one as `csp.violation`. Nothing is stored. The log goes to stdout, so the
 * reports live as long as the hosting plan keeps logs — that is the honest size
 * of this fix: violations move from "nowhere" to "the Vercel logs", which is
 * enough to answer "would enforcing break the site?" over a few weeks of
 * looking, and not enough to keep a history.
 *
 * Not rate limited. A limiter here would have to key on the IP, and a bucket
 * per visitor IP is a new place personal data is kept, for an endpoint whose
 * worst abuse is noise in a log. Instead each request is bounded: at most
 * 16 KB read and five violations logged.
 *
 * Always answers 204 to a well-formed post, whether or not anything was worth
 * logging: a browser does nothing with the answer, and telling a prober which
 * inputs were "interesting" helps nobody.
 */
export async function POST(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") ?? "0")

  if (declaredLength > CSP_REPORT_MAX_BYTES) {
    return new NextResponse(null, { status: 413 })
  }

  const text = await request.text().catch(() => "")

  if (text.length > CSP_REPORT_MAX_BYTES) {
    return new NextResponse(null, { status: 413 })
  }

  let payload: unknown

  try {
    payload = JSON.parse(text)
  } catch {
    return new NextResponse(null, { status: 400 })
  }

  for (const violation of parseCspReports(payload)) {
    logWarn("csp.violation", { ...violation })
  }

  return new NextResponse(null, { status: 204 })
}
