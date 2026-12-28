"use client"

import { isIosDevice } from "@/lib/tools/file-device"
import { useIsClient } from "@/lib/use-is-client"

/**
 * The `accept` to render: nothing on iOS, the list everywhere else.
 *
 * Nothing on the server either, so that a picker opened before the page is
 * ready is never a filtered one on a phone.
 */
export function usePickerAccept(list: string): string | undefined {
  const isClient = useIsClient()

  return isClient && !isIosDevice(navigator) ? list : undefined
}
