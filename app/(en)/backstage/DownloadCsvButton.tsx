"use client"

import { Button } from "@/components/ui/button"

/** Saves a CSV the server already built. It adds nothing to it. */
export function DownloadCsvButton({ csv, filename }: { csv: string; filename: string }) {
  function download() {
    // The BOM is for Excel, which reads a UTF-8 file as Latin-1 without it.
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")

    anchor.href = url
    anchor.download = filename
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Button variant="outline" size="sm" onClick={download}>
      Download CSV
    </Button>
  )
}
