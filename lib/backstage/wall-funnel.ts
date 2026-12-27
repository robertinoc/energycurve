import { ratio, type Ratio } from "@/lib/backstage/acquisition"
import type { BackstageUserRow } from "@/lib/backstage/users"
import { SALES_WALLS, isSalesWall, type SalesWall } from "@/lib/product/sales-walls"

/**
 * Sales wall → checkout → payment, following the same account: PostHog's
 * distinct id is the profile id, and billing_events carries it too.
 *
 * What it can't do: `sales_wall_*` only leaves the server for browsers that
 * accepted analytics, so every wall count is a floor. "After the click" is
 * order in time, not cause.
 */

export const WALL_FUNNEL_DAYS = 90

export const WALL_EVENTS = [
  "sales_wall_shown",
  "sales_wall_clicked",
  "plan_limit_reached",
  "checkout_started",
] as const

export type WallEventName = (typeof WALL_EVENTS)[number]

/** One account × event × wall, aggregated by the query. */
export interface WallEventRow {
  profileId: string
  event: WallEventName
  wall: string | null
  capability: string | null
  /** Over the whole period read (a year). */
  firstAt: string
  lastAt: string
  /** Inside the funnel window only. */
  windowCount: number
  windowFirstAt: string | null
}

export interface WallEvents {
  rows: WallEventRow[]
  truncated: boolean
}

export const WALL_LABELS: Record<SalesWall, string> = {
  playlist_limit: "4th playlist",
  ai_ordering_limit: "AI orderings spent",
  score_improved: "Score improved",
  multi_set_split: "Split into sets",
}

/** The limit refusals that are the same moment as a wall. Not consent-gated. */
const WALL_OF_CAPABILITY: Record<string, SalesWall> = {
  active_playlists: "playlist_limit",
  ai_ordering: "ai_ordering_limit",
}

export interface WallFunnelRow {
  wall: SalesWall
  clicks: number
  accounts: number
  /** Of those accounts, how many started a checkout after their first click. */
  startedAfter: number
  /** Of those accounts, how many completed one after their first click. */
  paidAfter: number
  /** paidAfter over accounts; `rate` is null under the minimum sample. */
  paidRate: Ratio
}

export interface WallFunnel {
  /** Null = PostHog could not be read: no click or checkout-start numbers. */
  walls: WallFunnelRow[] | null
  /** Accounts, whatever brought them there. */
  checkoutAccounts: number | null
  paidAccounts: number
  truncated: boolean
}

export function buildWallFunnel(
  users: BackstageUserRow[],
  events: WallEvents | null,
  checkouts: Array<{ profile_id: string; processed_at: string }>,
  now: Date = new Date()
): WallFunnel {
  const since = now.getTime() - WALL_FUNNEL_DAYS * 24 * 60 * 60 * 1000
  const counted = new Set(
    users.filter((user) => user.plan !== "courtesy").map((user) => user.id)
  )
  const lastPaid = new Map<string, number>()

  for (const checkout of checkouts) {
    const at = new Date(checkout.processed_at).getTime()

    if (counted.has(checkout.profile_id) && at >= since) {
      lastPaid.set(
        checkout.profile_id,
        Math.max(at, lastPaid.get(checkout.profile_id) ?? 0)
      )
    }
  }

  if (!events) {
    return { walls: null, checkoutAccounts: null, paidAccounts: lastPaid.size, truncated: false }
  }

  const inWindow = events.rows.filter(
    (row) => counted.has(row.profileId) && row.windowCount > 0
  )
  const lastStarted = new Map<string, number>()

  for (const row of inWindow) {
    if (row.event === "checkout_started") {
      lastStarted.set(
        row.profileId,
        Math.max(new Date(row.lastAt).getTime(), lastStarted.get(row.profileId) ?? 0)
      )
    }
  }

  const walls = SALES_WALLS.map((wall): WallFunnelRow => {
    const firstClick = new Map<string, number>()
    let clicks = 0

    for (const row of inWindow) {
      if (row.event !== "sales_wall_clicked" || row.wall !== wall) continue

      clicks += row.windowCount
      const at = new Date(row.windowFirstAt ?? row.lastAt).getTime()
      firstClick.set(row.profileId, Math.min(at, firstClick.get(row.profileId) ?? at))
    }

    const after = (times: Map<string, number>) =>
      [...firstClick].filter(([id, at]) => (times.get(id) ?? 0) >= at).length
    const paidAfter = after(lastPaid)

    return {
      wall,
      clicks,
      accounts: firstClick.size,
      startedAfter: after(lastStarted),
      paidAfter,
      paidRate: ratio(paidAfter, firstClick.size),
    }
  })

  return {
    walls,
    checkoutAccounts: lastStarted.size,
    paidAccounts: lastPaid.size,
    truncated: events.truncated,
  }
}

/**
 * Accounts that opened Stripe's page inside the window and have no completed
 * checkout at any time, nor a paid plan today. Gifted accounts are left out.
 */
export function checkoutsNotPaid(
  users: BackstageUserRow[],
  events: WallEvents,
  checkouts: Array<{ profile_id: string }>,
  now: Date = new Date()
): { started: number; accounts: string[] } {
  const since = now.getTime() - WALL_FUNNEL_DAYS * 24 * 60 * 60 * 1000
  const started = new Set(
    events.rows
      .filter(
        (row) => row.event === "checkout_started" && new Date(row.lastAt).getTime() >= since
      )
      .map((row) => row.profileId)
  )
  const completed = new Set(checkouts.map((checkout) => checkout.profile_id))
  const counted = users.filter((user) => user.plan !== "courtesy" && started.has(user.id))

  return {
    started: counted.length,
    accounts: counted
      .filter((user) => user.plan === "free" && user.paidAt === null && !completed.has(user.id))
      .map((user) => user.id),
  }
}

export interface WallSeen {
  wall: SalesWall
  /** The strongest thing on record: clicked over hit over shown. */
  how: "clicked" | "hit the limit" | "shown"
}

const HOW_RANK: Record<WallSeen["how"], number> = {
  shown: 0,
  "hit the limit": 1,
  clicked: 2,
}

/** The walls on record for an account before its first completed checkout. */
export function wallsBefore(
  profileId: string,
  paidAt: string,
  events: WallEvents
): WallSeen[] {
  const paid = new Date(paidAt).getTime()
  const seen = new Map<SalesWall, WallSeen["how"]>()

  for (const row of events.rows) {
    if (row.profileId !== profileId || new Date(row.firstAt).getTime() >= paid) {
      continue
    }

    const found: [SalesWall | null, WallSeen["how"]] =
      row.event === "plan_limit_reached"
        ? [WALL_OF_CAPABILITY[row.capability ?? ""] ?? null, "hit the limit"]
        : row.event === "sales_wall_clicked" || row.event === "sales_wall_shown"
          ? [
              isSalesWall(row.wall) ? row.wall : null,
              row.event === "sales_wall_clicked" ? "clicked" : "shown",
            ]
          : [null, "shown"]
    const [wall, how] = found

    if (wall && HOW_RANK[how] >= HOW_RANK[seen.get(wall) ?? "shown"]) {
      seen.set(wall, how)
    }
  }

  return SALES_WALLS.filter((wall) => seen.has(wall)).map((wall) => ({
    wall,
    how: seen.get(wall)!,
  }))
}
