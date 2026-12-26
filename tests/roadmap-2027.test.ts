import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

/**
 * docs/roadmap-2027/roadmap.html is the source of an artifact two accounts
 * publish. Its page looks a task's status up by name, so a typo in a STATUS key
 * fails silently: the task just keeps reading "Por hacer".
 */

const html = readFileSync(
  join(process.cwd(), "docs", "roadmap-2027", "roadmap.html"),
  "utf8"
)

/** The literal assigned to `var NAME=`, evaluated. The file is ours. */
function literal<T>(name: string, close: "}" | "]"): T {
  const source = html.match(
    new RegExp(`^var ${name}=([\\s\\S]*?^\\${close});`, "m")
  )?.[1]

  if (!source) throw new Error(`roadmap.html has no ${name}`)

  return new Function(`return ${source}`)() as T
}

describe("docs/roadmap-2027/roadmap.html", () => {
  const status = literal<Record<string, string>>("STATUS", "}")
  const tasks = [
    ...literal<string[][]>("Q1", "]"),
    ...literal<string[][]>("REST", "]"),
  ].map((task) => task[2])

  it("has tasks to check against", () => {
    expect(tasks.length).toBeGreaterThan(50)
  })

  it("names exactly one task with each STATUS key", () => {
    const wrong = Object.keys(status).filter(
      (key) => tasks.filter((task) => task === key).length !== 1
    )

    expect(
      wrong,
      "each of these matches no task, or more than one: fix the key, or give the repeated task its own name"
    ).toEqual([])
  })

  it("uses only the states the page can draw", () => {
    expect(
      Object.values(status).filter((value) => !["prog", "done", "block"].includes(value))
    ).toEqual([])
  })
})
