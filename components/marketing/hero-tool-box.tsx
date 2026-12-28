"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Upload } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { capturePublicSiteEvent } from "@/lib/analytics/public-site-events"
import { localizedPath } from "@/lib/content/locale-routing"
import type { SiteLocale } from "@/lib/content/site-copy"
import { EXAMPLE_HASH, handOffFile } from "@/lib/tools/handoff"
import { TOOL_UPLOAD_ACCEPT } from "@/lib/tools/upload-accept"
import { usePickerAccept } from "@/lib/tools/use-picker-accept"
import { cn } from "@/lib/utils"

/**
 * The hero's main action: the free tool's front door.
 *
 * Drop a file, or pick one, and the tool opens with it already loaded; or open
 * the example set, for whoever has no export at hand — which is everybody on a
 * phone. The buttons come before the explanation for the same reason: on a small
 * screen the text would push them under the install and consent banners.
 * The file goes across in memory (`lib/tools/handoff.ts`) and is read by
 * the tool, not here.
 */
export function HeroToolBox({
  copy,
  locale,
}: {
  copy: { title: string; body: string; choose: string; example: string }
  locale: SiteLocale
}) {
  const router = useRouter()
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const accept = usePickerAccept(TOOL_UPLOAD_ACCEPT)
  const toolPath = localizedPath("/tools/energy-curve", locale)

  function open(file: File | null | undefined, method: "picked" | "dropped") {
    if (!file) {
      return
    }

    capturePublicSiteEvent("hero_tool_used", { locale, method })
    handOffFile(file)
    router.push(toolPath)
  }

  // The picker is a <label>, so it opens before React has attached. A file
  // chosen in that window fired its change event at nobody; it is still in the
  // input, so it is read here once.
  const openRef = useRef(open)
  useEffect(() => {
    openRef.current(input.current?.files?.[0], "picked")
  }, [])

  return (
    <div
      data-testid="hero-tool"
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        open(event.dataTransfer.files?.[0], "dropped")
      }}
      className={cn(
        "mx-auto w-full max-w-2xl rounded-[22px] border border-dashed p-4 transition-colors sm:p-6",
        dragging ? "border-ec-cyan bg-white/[0.08]" : "border-white/25 bg-white/[0.04]"
      )}
    >
      <p className="flex items-center justify-center gap-2.5 font-heading text-base font-semibold text-white sm:text-lg">
        <Upload aria-hidden className="hidden size-5 shrink-0 text-ec-cyan sm:block" />
        {copy.title}
      </p>
      <div className="mt-3 flex flex-col items-stretch justify-center gap-2.5 sm:gap-3 sm:flex-row sm:items-center">
        <input
          ref={input}
          id="hero-tool-file"
          type="file"
          accept={accept}
          className="peer sr-only"
          // Clicking the label clicks the input, and the keyboard lands on the
          // input directly: here, one press is one event either way.
          onClick={() => capturePublicSiteEvent("hero_click", { locale, button: "choose_file" })}
          onChange={(event) => open(event.target.files?.[0], "picked")}
        />
        <label
          htmlFor="hero-tool-file"
          className={cn(
            buttonVariants({ size: "lg" }),
            "ec-gradient-bg cursor-pointer text-white peer-focus-visible:ring-3 peer-focus-visible:ring-ec-cyan"
          )}
        >
          {copy.choose}
        </label>
        <Link
          href={`${toolPath}${EXAMPLE_HASH}`}
          onClick={() => capturePublicSiteEvent("hero_click", { locale, button: "example" })}
          className={cn(
            buttonVariants({ size: "lg", variant: "secondary" }),
            "text-ec-cyan"
          )}
        >
          {copy.example}
        </Link>
      </div>
      <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-white/70">{copy.body}</p>
    </div>
  )
}
