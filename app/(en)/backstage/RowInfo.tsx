import { Info } from "lucide-react"

/**
 * The fine print of a table row, in the browser's own popover: it opens over
 * the page, so a table that scrolls sideways can't cut it, and Escape or a tap
 * outside closes it.
 */
export function RowInfo({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`Source and limits of «${label}»`}
        className="shrink-0 rounded-full p-1.5 text-ec-text-dim hover:text-ec-text"
      >
        <Info className="size-3.5" aria-hidden />
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-label={label}
        className="m-auto w-[min(26rem,calc(100vw-2rem))] space-y-2.5 rounded-2xl border border-ec-border-strong bg-ec-surface p-5 text-left text-[13px] leading-5 font-normal whitespace-normal text-ec-text-muted shadow-2xl backdrop:bg-black/60"
      >
        {children}
      </div>
    </>
  )
}
