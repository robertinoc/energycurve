/**
 * Which accounts are ours, and so should not count as users
 * (docs/backstage-contract.md, «Internal accounts»).
 *
 * **Not applied to any total yet.** The panel only says how many accounts match,
 * so the rule can be checked against the real list before it moves numbers that
 * earlier snapshots were taken with.
 *
 * Gifted accounts (`COMP_PRO_PLUS_EMAILS`) are not internal for being gifted:
 * they have their own card, and excluding them would leave it at zero.
 */

export const INTERNAL_REASONS = [
  "admin",
  "admin_alias",
  "own_domain",
  "reserved_domain",
  "listed",
] as const

export type InternalReason = (typeof INTERNAL_REASONS)[number]

export const INTERNAL_REASON_LABELS: Record<InternalReason, string> = {
  admin: "backstage admin",
  admin_alias: "+alias of an admin",
  own_domain: "@energycurve.app",
  reserved_domain: "example or .test address",
  listed: "BACKSTAGE_INTERNAL_EMAILS",
}

export interface InternalLists {
  adminEmails: string[]
  /** Raw `BACKSTAGE_INTERNAL_EMAILS`: anything the other rules can't know. */
  extra?: string
}

const OWN_DOMAINS = ["energycurve.app"]
/** RFC 2606: nobody real has an address on these. */
const RESERVED = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost)$/

export function internalReason(email: string, lists: InternalLists): InternalReason | null {
  const address = email.trim().toLowerCase()
  const [local = "", domain = ""] = address.split("@")
  const admins = lists.adminEmails.map((admin) => admin.toLowerCase())

  if (admins.includes(address)) return "admin"
  if (local.includes("+") && admins.includes(`${local.split("+")[0]}@${domain}`)) return "admin_alias"
  if (OWN_DOMAINS.includes(domain)) return "own_domain"
  if (RESERVED.test(domain)) return "reserved_domain"

  const listed = (lists.extra ?? "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)

  return listed.includes(address) ? "listed" : null
}

export interface InternalSummary {
  total: number
  byReason: Array<{ reason: InternalReason; count: number }>
}

export function summarizeInternal(emails: string[], lists: InternalLists): InternalSummary {
  const found = emails.map((email) => internalReason(email, lists))

  return {
    total: found.filter(Boolean).length,
    byReason: INTERNAL_REASONS.map((reason) => ({
      reason,
      count: found.filter((value) => value === reason).length,
    })).filter((row) => row.count > 0),
  }
}
