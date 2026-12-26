import Link from "next/link"

import { PLAN_CATEGORY_LABELS } from "@/lib/backstage/plan-category"
import {
  buildRevenueReport,
  type RevenueData,
  type RevenueReport,
} from "@/lib/backstage/revenue"
import type { BackstageUserRow } from "@/lib/backstage/users"
import {
  WALL_FUNNEL_DAYS,
  WALL_LABELS,
  buildWallFunnel,
  wallsBefore,
  type WallEvents,
  type WallFunnel,
} from "@/lib/backstage/wall-funnel"

import { Bento, BentoLabel } from "./BackstagePrimitives"

/**
 * Revenue on the Users tab: who pays, who stopped and why, and the path from a
 * sales wall to a payment. Server component; every number carries its source
 * and its limit next to it, like the rest of the panel.
 */

function day(value: string | null): string {
  return value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—"
}

function money(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(cents / 100)
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-[10.5px] leading-4 text-ec-text-dim">{children}</p>
}

function Table({
  headers,
  rows,
  empty,
}: {
  headers: string[]
  rows: Array<{ key: string; cells: React.ReactNode[] }>
  empty: string
}) {
  if (rows.length === 0) {
    return <p className="text-[13px] text-white/50">{empty}</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-[13px]">
        <thead>
          <tr className="border-b border-ec-border font-mono text-[10px] font-bold tracking-[0.08em] text-ec-text-dim uppercase">
            {headers.map((header) => (
              <th key={header} className="px-2.5 py-2">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-ec-border/60 last:border-b-0">
              {row.cells.map((cell, index) => (
                <td key={headers[index]} className="px-2.5 py-2 text-ec-text-muted">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function accountLink(account: string) {
  return (
    <Link
      href={`/backstage?q=${encodeURIComponent(account)}#users-table`}
      className="font-medium text-ec-text hover:underline"
    >
      {account}
    </Link>
  )
}

function Paying({
  report,
  wallEvents,
}: {
  report: RevenueReport
  wallEvents: WallEvents | null
}) {
  return (
    <Bento tone="panel" className="space-y-3 p-5">
      <BentoLabel>Paying today · {report.paying.length}</BentoLabel>
      <Table
        headers={["Account", "Plan", "First checkout", "Next renewal", "Cancellation", "Walls before paying"]}
        empty="Nobody is on a paid plan today."
        rows={report.paying.map((row) => {
          const walls =
            wallEvents && row.firstCheckoutAt
              ? wallsBefore(row.id, row.firstCheckoutAt, wallEvents)
              : null

          return {
            key: row.id,
            cells: [
              accountLink(row.account),
              `${PLAN_CATEGORY_LABELS[row.plan]}${row.cadence ? ` · ${row.cadence}` : ""}${row.pastDue ? " · payment failing" : ""}`,
              row.firstCheckoutAt
                ? `${day(row.firstCheckoutAt)}${row.endedSinceFirstCheckout ? " · a subscription ended since" : ""}`
                : "none on record",
              day(row.nextRenewalAt),
              row.cancelAt ? `ends ${day(row.cancelAt)}` : "none scheduled",
              walls === null
                ? "can't tell"
                : walls.length === 0
                  ? "none recorded"
                  : walls.map((seen) => `${WALL_LABELS[seen.wall]} (${seen.how})`).join(", "),
            ],
          }
        })}
      />
      <Note>
        Plan and dates: the profile, as Stripe&apos;s webhooks left it. First
        checkout: billing_events, which starts in August 2026. Walls: PostHog,
        events before that checkout; «shown» and «clicked» exist only for
        accounts that accepted analytics, so «none recorded» is not «saw none».
        Courtesy accounts are not listed
        {report.courtesyWithCheckout > 0
          ? ` (${report.courtesyWithCheckout} of them completed a checkout)`
          : ""}
        .
      </Note>
    </Bento>
  )
}

function Stopped({
  report,
  wallEvents,
  orphanCheckouts,
}: {
  report: RevenueReport
  wallEvents: WallEvents | null
  orphanCheckouts: number | null
}) {
  return (
    <Bento tone="panel" className="space-y-3 p-5">
      <BentoLabel>Paid and stopped · {report.stopped.length}</BentoLabel>
      <Table
        headers={["Account", "First checkout", "Ended", "Reason", "Walls before paying"]}
        empty="Nobody who completed a checkout is off a paid plan."
        rows={report.stopped.map((row) => {
          const walls = wallEvents
            ? wallsBefore(row.id, row.firstCheckoutAt, wallEvents)
            : null

          return {
            key: row.id,
            cells: [
              accountLink(row.account),
              day(row.firstCheckoutAt),
              row.endedAt
                ? day(row.endedAt)
                : `no end recorded (status: ${row.status ?? "none"})`,
              row.reason ?? "no reason recorded",
              walls === null
                ? "can't tell"
                : walls.length === 0
                  ? "none recorded"
                  : walls.map((seen) => `${WALL_LABELS[seen.wall]} (${seen.how})`).join(", "),
            ],
          }
        })}
      />
      <Note>
        «Paid» is a completed checkout, which a 100% promo code also completes.
        Ended: when the webhook processed the subscription&apos;s deletion.
        Reason: the option picked in Stripe&apos;s portal, when there was one.
        {orphanCheckouts === null
          ? " Checkouts of deleted accounts could not be counted."
          : orphanCheckouts > 0
            ? ` ${orphanCheckouts} completed ${orphanCheckouts === 1 ? "checkout belongs" : "checkouts belong"} to deleted accounts and can't be listed.`
            : ""}
      </Note>
    </Bento>
  )
}

function Estimate({ report }: { report: RevenueReport }) {
  const { estimate } = report

  return (
    <Bento tone="panel" className="space-y-2 p-5">
      <BentoLabel>Estimated monthly revenue</BentoLabel>
      {estimate.available ? (
        <p className="font-heading text-3xl leading-none font-bold text-ec-violet">
          {money(estimate.cents, estimate.currency)}
        </p>
      ) : (
        <p className="text-[13px] text-white/60">{estimate.why}</p>
      )}
      <Note>
        {estimate.available
          ? `List price of ${estimate.subscriptions} subscriptions, a yearly one counted as a twelfth, cancellations not yet in effect included. Before Stripe fees, taxes and refunds: not money received. `
          : ""}
        Monthly or yearly is not a column: it is read from stored Stripe events,
        which are dropped after 90 days.
      </Note>
    </Bento>
  )
}

function Funnel({ funnel }: { funnel: WallFunnel }) {
  return (
    <Bento tone="panel" className="space-y-3 p-5">
      <BentoLabel>Sales walls · last {WALL_FUNNEL_DAYS} days</BentoLabel>
      {funnel.walls === null ? (
        <p className="text-[13px] text-white/60">
          PostHog could not be read, so there are no click or checkout-start
          numbers. That is not zero.
        </p>
      ) : (
        <Table
          headers={["Wall", "Clicks", "Accounts", "Then started checkout", "Then paid"]}
          empty="No walls."
          rows={funnel.walls.map((row) => ({
            key: row.wall,
            cells: [
              WALL_LABELS[row.wall],
              row.clicks,
              row.accounts,
              row.startedAfter,
              row.paidRate.rate === null
                ? row.paidAfter
                : `${row.paidAfter} (${Math.round(row.paidRate.rate * 100)}% of ${row.paidRate.of})`,
            ],
          }))}
        />
      )}
      <p className="text-[13px] text-white/70">
        All accounts, with or without a wall:{" "}
        {funnel.checkoutAccounts === null
          ? "checkout starts unknown"
          : `${funnel.checkoutAccounts} started a checkout`}
        , {funnel.paidAccounts} completed one.
      </p>
      <Note>
        Clicks: PostHog sales_wall_clicked, only browsers that accepted
        analytics, so a floor. Starts: checkout_started. Payments: billing_events
        in Supabase, everyone. «Then» is the same account later in time, not
        proof the wall caused it; one account can count under several walls. An
        upgrade made in Stripe&apos;s portal (PRO to PRO+) opens no checkout.
        Accounts that no longer exist and courtesy accounts are left out. No
        percentage under 20 accounts.
        {funnel.truncated ? " The event read hit its row limit: counts are incomplete." : ""}
      </Note>
    </Bento>
  )
}

export function RevenuePanel({
  users,
  data,
  wallEvents,
}: {
  users: BackstageUserRow[]
  data: RevenueData | null
  wallEvents: WallEvents | null
}) {
  const report = data ? buildRevenueReport(users, data) : null

  return (
    <section className="space-y-3" aria-label="Revenue">
      <h2 className="font-heading text-xl font-bold">Revenue</h2>
      {data && report ? (
        <>
          <Paying report={report} wallEvents={wallEvents} />
          <Stopped report={report} wallEvents={wallEvents} orphanCheckouts={data.orphanCheckouts} />
          <Estimate report={report} />
          <Funnel funnel={buildWallFunnel(users, wallEvents, data.checkouts)} />
        </>
      ) : (
        <Bento tone="panel" className="p-5">
          <p className="text-[13px] text-white/60">
            Billing data could not be read, so this panel says nothing rather
            than show part of it.
          </p>
        </Bento>
      )}
    </section>
  )
}
