import { withAuth } from "@workos-inc/authkit-nextjs"
import { NextResponse } from "next/server"

import { markSmartOrderCancelled } from "@/services/smart-order-cancel-service"
import { getOwnedPlaylist } from "@/services/playlist-service"
import { syncProfileFromWorkOSUser } from "@/services/profile-service"

export const dynamic = "force-dynamic"

/**
 * The durable side of the DJ's "Cancel" for a smart ordering.
 *
 * The workbench aborts its fetch when the DJ cancels, which on most runtimes
 * reaches the smart-order route and stops the run before it charges. On Vercel
 * that abort does not reach the route reliably, so Cancel also POSTs the run's
 * id here. We record it; the in-flight request reads the marker right before it
 * would charge the quota and record the AI run, and skips both (see the
 * smart-order route's `afterResult` and smart-order-cancel-service).
 *
 * Nothing here spends money or changes the playlist, so it stays cheap: auth, a
 * well-formed run id, ownership of the playlist the Cancel came from, then the
 * marker. A missed marker costs the current behaviour (a cancelled run charged),
 * never a crash — the marker is a random uuid, so this is safe even before
 * migration 0038 is applied.
 */

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const { user } = await withAuth()

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let orderId: unknown
  try {
    orderId = (await request.json())?.orderId
  } catch {
    orderId = undefined
  }

  if (typeof orderId !== "string" || !UUID.test(orderId)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 })
  }

  const profile = await syncProfileFromWorkOSUser({
    id: user.id,
    email: user.email,
    firstName: user.firstName ?? null,
    lastName: user.lastName ?? null,
  })

  // Ownership of the playlist the Cancel came from. The marker is keyed by the
  // random run id, not the playlist, so this is not what secures it — it just
  // keeps the endpoint from being a general-purpose writer for anyone with a
  // session.
  const playlist = await getOwnedPlaylist(profile.id, id)

  if (!playlist) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  await markSmartOrderCancelled(orderId)

  return NextResponse.json({ ok: true })
}
