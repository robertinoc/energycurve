/** Where a panel's numbers come from and what they leave out: there, closed. */
export function AboutData({
  label = "About this data",
  children,
}: {
  label?: string
  children: React.ReactNode
}) {
  return (
    <details className="text-[12px] leading-5 text-ec-text-dim">
      <summary className="w-fit cursor-pointer select-none hover:text-ec-text-muted">
        {label}
      </summary>
      <div className="mt-2 space-y-2">{children}</div>
    </details>
  )
}
