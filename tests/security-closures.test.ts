import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * Three findings of the September audit were closed by a dependency, and until
 * 16/12/2026 nothing held them closed. The register cited `package.json` as the
 * evidence for S-01 — a file that would have kept "proving" the fix after a
 * downgrade, because it proves nothing about a version on its own.
 *
 * These read `package-lock.json`, which is what `npm ci` installs and what the
 * build ships.
 *
 * - **S-01** (middleware bypass in Next, fixed in 16.3.4) and the `next/og`
 *   remote code execution found in October (GHSA-vcvr-r3jv-pc5j, fixed in
 *   16.3.6): `next` must not go below 16.3.6.
 * - **S-02** (entity expansion in `fast-xml-parser`, fixed in 5.11.1): the
 *   parser of the Rekordbox and Traktor imports must not go below 5.11.1.
 * - **S-09** (licences): nothing GPL or AGPL anywhere in the tree, and the one
 *   LGPL family the audit declared — sharp's native libvips binaries — is the
 *   only one. A second LGPL package is not forbidden; it is a decision, and this
 *   is where it gets made instead of discovered.
 *
 * What these do **not** say: that the versions are free of advisories. A floor
 * holds a fixed bug fixed; it cannot see the next one. On 16/12/2026
 * `npm audit --omit=dev` reported a new critical in `next` (≤ 16.4.4) and two
 * moderate denial-of-service advisories in `fast-xml-parser` (≤ 5.12.0) — that
 * is finding S-10, reopened in the register, and the dependency work that
 * answers it raises these floors rather than replacing them.
 */

interface LockPackage {
  version?: string
  license?: string
}

const LOCK = JSON.parse(
  readFileSync(join(process.cwd(), "package-lock.json"), "utf8")
) as { packages: Record<string, LockPackage> }

function installed(name: string): string {
  const version = LOCK.packages[`node_modules/${name}`]?.version

  if (!version) {
    throw new Error(`${name} is not in package-lock.json`)
  }

  return version
}

/** Plain x.y.z comparison; prerelease tags are not something we install. */
function atLeast(version: string, floor: string): boolean {
  const a = version.split(/[.-]/).slice(0, 3).map(Number)
  const b = floor.split(".").map(Number)

  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) {
      return a[index] > b[index]
    }
  }

  return true
}

describe("the comparison itself", () => {
  it("orders versions numerically, not as strings", () => {
    expect(atLeast("16.10.0", "16.3.6")).toBe(true)
    expect(atLeast("16.3.5", "16.3.6")).toBe(false)
    expect(atLeast("16.3.6", "16.3.6")).toBe(true)
    expect(atLeast("5.9.3", "5.11.1")).toBe(false)
  })
})

describe("fixed vulnerabilities stay fixed", () => {
  it("S-01 and the next/og RCE: next is at least 16.3.6", () => {
    expect(atLeast(installed("next"), "16.3.6"), `next ${installed("next")}`).toBe(true)
  })

  it("S-02: fast-xml-parser is at least 5.11.1", () => {
    const version = installed("fast-xml-parser")

    expect(atLeast(version, "5.11.1"), `fast-xml-parser ${version}`).toBe(true)
  })
})

describe("S-09: licences", () => {
  const entries = Object.entries(LOCK.packages).filter(([path]) => path !== "")

  it("read the whole tree, so the checks below are not vacuous", () => {
    expect(entries.length).toBeGreaterThan(500)
  })

  it("has nothing GPL or AGPL", () => {
    const copyleft = entries
      .filter(([, pkg]) => /(^|[^L])\bA?GPL/.test(pkg.license ?? ""))
      .map(([path, pkg]) => `${path} (${pkg.license})`)

    expect(copyleft).toEqual([])
  })

  it("has LGPL only in the family the audit declared", () => {
    const lgpl = entries
      .filter(([, pkg]) => /LGPL/.test(pkg.license ?? ""))
      .map(([path]) => path)

    expect(lgpl.length).toBeGreaterThan(0)

    for (const path of lgpl) {
      expect(path, "a new LGPL package needs the S-09 reasoning written for it").toMatch(
        /^node_modules\/@img\/sharp-/
      )
    }
  })
})
