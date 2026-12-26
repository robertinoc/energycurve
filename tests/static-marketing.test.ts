import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * One request-reading line in a file every route shares takes the whole public
 * site off the CDN, and nothing looks broken when it happens. It lasted from the
 * day the 404 page was written until 26/12/2026, with a comment above the line
 * saying it must never be there. e2e/static-marketing.spec.ts checks the result
 * on the built app; this names the file.
 */
const SHARED = [
  "app/not-found.tsx",
  "app/(en)/not-found.tsx",
  "app/(en)/layout.tsx",
  "app/(en)/error.tsx",
  "app/(es)/layout.tsx",
  "app/(es)/es/not-found.tsx",
  "components/layout/site-html.tsx",
  "components/layout/visitor-not-found.tsx",
  "components/layout/not-found-content.tsx",
]

const READS_THE_REQUEST =
  /from "next\/headers"|from "@\/lib\/server-locale"|force-dynamic|\bconnection\(\)|withAuth/

describe("what every public page shares", () => {
  it.each(SHARED)("%s doesn't read the request", (file) => {
    const path = join(process.cwd(), file)

    expect(existsSync(path), "moved? update the list").toBe(true)
    expect(readFileSync(path, "utf8")).not.toMatch(READS_THE_REQUEST)
  })
})
