import { expect, test } from "@playwright/test"

import { accountFor, skipReason } from "./helpers/accounts"

/** A wrong password keeps the address, so it is typed once. */

const free = accountFor("free")

test.use({ storageState: { cookies: [], origins: [] } })

test("LOGIN.E2E · the address survives a wrong password", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "auth-free", "Runs once.")
  test.skip(!free, skipReason("free"))

  await page.goto("/login")
  await page.locator("#login-email").fill(free!.email)
  await page.locator("#login-password").fill("not-the-password-1")
  await page.locator('form button[type="submit"]').click()

  await expect(page).toHaveURL(/error=invalid_credentials/, { timeout: 30_000 })
  await expect(page.locator("#login-email")).toHaveValue(free!.email)
  await expect(page.locator("#login-password")).toHaveValue("")
  expect(page.url()).not.toContain(encodeURIComponent(free!.email))

  // And the second try goes through.
  await page.locator("#login-password").fill(free!.password)
  await page.locator('form button[type="submit"]').click()
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 })
})
