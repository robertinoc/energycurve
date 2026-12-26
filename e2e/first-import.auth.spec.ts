import { expect, test } from "@playwright/test"

import { asRekordboxXml, syntheticPlaylist } from "../tests/fixtures/playlists"
import { accountFor, skipReason } from "./helpers/accounts"
import { registryFor } from "./helpers/cleanup"
import { DEV_DB_SKIP_REASON, devDb, devDbConfigured, profileIdFor } from "./helpers/dev-db"

/**
 * The first import of an account that never analysed ends on the curve, with
 * nothing else to press (docs/conversion-plan.md §6).
 */

const free = accountFor("free")
const registry = () => registryFor("free", free?.email ?? null)

test.afterEach(async () => {
  await registry().deleteAll()
})

test("PRIMER.E2E · a first import lands on the analysis, with what was read on top", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "auth-free", "Runs once, as the FREE account.")
  test.skip(!free, skipReason("free"))
  test.skip(!devDbConfigured(), DEV_DB_SKIP_REASON)
  test.setTimeout(120_000)

  // "Never analysed, never imported" is the case under test. The account is
  // shared, so it is checked rather than assumed: nothing is deleted to get it.
  const ownerId = await profileIdFor(free!.email)
  const [analyses, imports] = await Promise.all([
    devDb().from("analyses").select("id", { count: "exact", head: true }).eq("user_id", ownerId),
    devDb()
      .from("playlists")
      .select("id", { count: "exact", head: true })
      .eq("user_id", ownerId)
      .not("import_source", "is", null),
  ])
  test.skip(
    analyses.count !== 0 || imports.count !== 0,
    "The FREE account already has imports or analyses: not a first import. Skipped, not passed."
  )

  await page.goto("/dashboard/playlists")
  await page.waitForLoadState("networkidle")

  const input = page.locator("#import-file")
  const form = page.locator("form").filter({ has: input })

  await input.setInputFiles({
    name: "very-first.xml",
    mimeType: "text/xml",
    buffer: Buffer.from(asRekordboxXml(syntheticPlaylist({ length: 10 }))),
  })
  await expect(form.getByText("very-first.xml")).toBeVisible()
  await form.locator("#import-genre").click()
  await page.getByRole("option", { name: "Techno", exact: true }).click()
  await expect(form.locator('input[name="genre"]')).toHaveValue("techno")
  await form.locator('button[type="submit"]').click()

  await expect(page).toHaveURL(/\/dashboard\/playlists\/[0-9a-f-]{36}\/analysis/, {
    timeout: 60_000,
  })
  registry().add(/playlists\/([0-9a-f-]{36})/.exec(page.url())![1]!)

  const summary = page.getByTestId("import-summary")
  await expect(summary).toBeVisible({ timeout: 30_000 })
  await expect(summary.getByRole("link", { name: /open the set|abrir el set/i })).toBeVisible()
  await expect(page.locator("main h1")).toBeVisible()

  // The marker is dropped once said: a reload is an analysis somebody asked for.
  await expect(page).toHaveURL(/\/analysis$/)
  await page.reload()
  await page.waitForLoadState("networkidle")
  await expect(page.getByTestId("import-summary")).toHaveCount(0)
})
