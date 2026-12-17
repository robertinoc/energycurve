import { DASHBOARD_COPY } from "@/lib/content/dashboard-copy"
import type { SiteLocale } from "@/lib/content/site-copy"
import { cn } from "@/lib/utils"

/**
 * One quiet line that says which account this is: "Signed in as x@y".
 *
 * Lives under the mobile top bar of the dashboard shell, where the sidebar
 * (which already shows the email) is a closed drawer. A long address truncates
 * with an ellipsis; the whole address stays in the DOM, so a screen reader
 * reads it in full, and in `title`, so a long press or hover shows it.
 *
 * No hooks on purpose: it renders on the server and in a test without a router.
 */
export function SessionEmail({
  email,
  locale,
  className,
}: {
  email: string
  locale: SiteLocale
  className?: string
}) {
  const label = DASHBOARD_COPY.sessionEmail.signedInAs[locale]

  return (
    <p
      data-session-email=""
      title={`${label} ${email}`}
      className={cn(
        "flex min-w-0 items-baseline gap-1.5 text-xs leading-5",
        className
      )}
    >
      <span className="shrink-0 text-ec-text-dim">{label}</span>
      <span className="min-w-0 truncate font-medium text-ec-text-muted">
        {email}
      </span>
    </p>
  )
}
