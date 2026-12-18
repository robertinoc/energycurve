import { createHash } from "node:crypto"

/**
 * What an auth log line carries instead of the address.
 *
 * Auth events used to log the email in clear (threat model, "Datos personales
 * en logs"; spec F5, "Mails en los eventos de auth"). The trade-off was
 * debugging "I can't log in" against keeping addresses out of logs. A stable
 * hash keeps both: support hashes the address the person writes in with and
 * searches the logs for it, and a log reader alone does not see the address.
 *
 * Same rule as the contact form: the domain stays readable, because "every
 * failure is from one provider" is a diagnosis that needs no person.
 *
 * To find someone's lines:
 *   node -e 'console.log(require("crypto").createHash("sha256").update(process.argv[1].trim().toLowerCase()).digest("hex").slice(0,16))' person@example.com
 */
export function emailForLog(email: string | null | undefined): {
  emailHash: string | null
  emailDomain: string | null
} {
  const normalized = (email ?? "").trim().toLowerCase()

  if (!normalized) {
    return { emailHash: null, emailDomain: null }
  }

  const at = normalized.lastIndexOf("@")

  return {
    emailHash: createHash("sha256").update(normalized).digest("hex").slice(0, 16),
    emailDomain: at >= 0 ? normalized.slice(at + 1) || null : null,
  }
}
