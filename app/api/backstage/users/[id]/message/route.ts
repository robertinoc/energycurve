import { NextResponse, type NextRequest } from "next/server"

import { getBackstageApiSession } from "@/lib/backstage/guard"
import {
  BACKSTAGE_UUID_PATTERN,
  limitBackstageWrite,
} from "@/lib/backstage/write-guard"
import { isTrustedOrigin } from "@/lib/http/trusted-origin"
import { logError, logWarn } from "@/lib/observability/logger"
import { sendBackstageMessage } from "@/services/backstage-service"

type RouteContext = { params: Promise<{ id: string }> }

const MAX_SUBJECT = 150
const MAX_BODY = 4000

/**
 * Emails a customer from the panel, as the admin.
 *
 * Same preamble as the other backstage writes — admin session, same-origin,
 * rate limit, uuid — and it did not have the middle three until 16/12/2026.
 * The endpoint arrived after S-12 had been closed as "every cookie-authenticated
 * write checks the origin", and nothing held that sentence to the new file.
 *
 * The origin check matters more here than it looks: `request.json()` parses
 * the body whatever its content type, so a cross-site `text/plain` form post —
 * which a browser sends without a preflight — could otherwise reach this
 * handler with a well-formed JSON body. Whether the session cookie rides along
 * depends on its SameSite attribute, which is the auth library's to set and
 * not something this route should be relying on.
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const session = await getBackstageApiSession()

  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }

  if (!isTrustedOrigin(request)) {
    logWarn("backstage.untrusted_origin", {
      origin: request.headers.get("origin"),
      actorEmail: session.email,
    })

    return NextResponse.json({ error: "Untrusted origin." }, { status: 403 })
  }

  const limited = await limitBackstageWrite(session)

  if (limited) {
    return limited
  }

  const { id } = await context.params

  // S-13 again: a malformed id is "no such user", not a trip to Postgres.
  if (!BACKSTAGE_UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "User not found." }, { status: 404 })
  }
  const payload = (await request.json().catch(() => null)) as {
    subject?: unknown
    body?: unknown
  } | null

  const subject = typeof payload?.subject === "string" ? payload.subject.trim() : ""
  const body = typeof payload?.body === "string" ? payload.body.trim() : ""

  if (!subject || !body) {
    return NextResponse.json(
      { error: "Both a subject and a message are required." },
      { status: 400 }
    )
  }

  if (subject.length > MAX_SUBJECT || body.length > MAX_BODY) {
    return NextResponse.json(
      { error: "The subject or message is too long." },
      { status: 400 }
    )
  }

  try {
    const result = await sendBackstageMessage(id, subject, body, session.email)

    if (result.sent) {
      return NextResponse.json({ sent: true })
    }

    const responses: Record<typeof result.reason, [string, number]> = {
      not_configured: [
        "Email delivery is not configured (RESEND_API_KEY / RESEND_FROM_EMAIL).",
        503,
      ],
      not_found: ["User not found.", 404],
      send_failed: ["Resend did not accept the email. Check the logs.", 502],
    }
    const [error, status] = responses[result.reason]

    return NextResponse.json({ error }, { status })
  } catch (error) {
    logError("backstage.message_failed", error, { profileId: id })

    return NextResponse.json(
      { error: "Unable to send the message." },
      { status: 500 }
    )
  }
}
