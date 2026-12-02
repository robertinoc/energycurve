import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

/**
 * A `"use server"` file may export only async functions. Next turns every
 * export into an action reference, and anything else — a constant, a class, a
 * sync function — makes the module throw when an action from it runs:
 * «A "use server" file can only export async functions, found object».
 *
 * Type-checking and unit tests don't see it (they import the module as plain
 * TypeScript), and neither does `next build`: it surfaces as a 500 at runtime.
 * That is how every action on /dashboard/account — saving the name, filing a
 * privacy request, deleting the account — failed in a production build for
 * the constant `IDLE_ACCOUNT_STATE`. This reads every such file instead.
 */

const ROOTS = ["app", "lib", "services", "components"]

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      return name === "node_modules" ? [] : sourceFiles(path)
    }
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

const serverActionFiles = ROOTS.flatMap(sourceFiles).filter((path) =>
  /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*["']use server["']/.test(
    readFileSync(path, "utf8")
  )
)

// Allowed: async functions, and types (erased before Next sees the module).
const ALLOWED = /^export\s+(?:async\s+function|type\s|interface\s|declare\s)/

describe('"use server" files', () => {
  it("are found", () => {
    expect(serverActionFiles).toContain("app/(en)/dashboard/account/actions.ts")
  })

  it("export nothing but async functions and types", () => {
    const offenders = serverActionFiles.flatMap((path) =>
      readFileSync(path, "utf8")
        .split("\n")
        .map((line, index) => ({ line, index }))
        .filter(({ line }) => /^export\s/.test(line) && !ALLOWED.test(line))
        .map(({ line, index }) => `${path}:${index + 1}: ${line.trim()}`)
    )

    expect(offenders).toEqual([])
  })
})
