import { gunzipSync } from "node:zlib"

import { expect, test, type Page } from "@playwright/test"

import { LOGO_HOME_LABEL } from "../lib/content/brand-copy"
import { localizedPath, type LocalizedPath } from "../lib/content/locale-routing"
import { isSetupRequiredScreen, LOGIN_NOT_CONFIGURED } from "./helpers/environment"

/**
 * Rows of the manual test bench (docs/qa/banco-de-pruebas.html) that a browser
 * can answer on its own, without an account.
 *
 * Each test names its row. The row left the bench when this test landed, and
 * docs/qa/automatizacion-banco-2026-10.md says which test replaced which row.
 * What stayed on the bench is what needs a person: an ear, a phone in a hand,
 * a screen reader, or a judgement about copy.
 */

// --- N · the Resources menu --------------------------------------------------

/** The Resources trigger on desktop, in whichever language the page is in. */
function resourcesTrigger(page: Page) {
  return page.getByRole("button", { name: /^(resources|recursos)$/i }).first()
}

test.describe("the Resources menu (banco N)", () => {
  test("N.1 · opens with Enter, takes Tab inside, and Escape gives focus back", async ({
    page,
    isMobile,
    browserName,
  }) => {
    test.skip(isMobile, "Below lg the groups live in the hamburger panel, already open: N.3.")

    await page.goto("/")
    const trigger = resourcesTrigger(page)
    await trigger.focus()
    await page.keyboard.press("Enter")

    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    const panel = page.locator(`#${await trigger.getAttribute("aria-controls")}`)
    await expect(panel).toBeVisible()

    // Safari only Tabs to links with a setting most people never turn on, so
    // "Tab enters the panel" is a fact about Chromium and Firefox. Escape and
    // the focus coming back are true everywhere.
    if (browserName !== "webkit") {
      await page.keyboard.press("Tab")
      expect(
        await panel.evaluate((node) => node.contains(document.activeElement)),
        "the first Tab lands inside the panel"
      ).toBe(true)
    }

    await page.keyboard.press("Escape")
    await expect(panel).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  for (const width of [1440, 1280]) {
    test(`N.2 · the panel fits a ${width}px laptop screen`, async ({ page, isMobile }) => {
      test.skip(isMobile, "A desktop width; the phone is N.3.")

      await page.setViewportSize({ width, height: 800 })
      await page.goto("/")
      const trigger = resourcesTrigger(page)
      await trigger.click()

      const panel = page.locator(`#${await trigger.getAttribute("aria-controls")}`)
      const box = await panel.boundingBox()

      expect(box, "the panel is on screen").not.toBeNull()
      expect(box!.x).toBeGreaterThanOrEqual(0)
      expect(box!.x + box!.width).toBeLessThanOrEqual(width)
      expect(box!.y + box!.height, "not cut off at the bottom").toBeLessThanOrEqual(800)
    })
  }

  test("N.3 · at 390px the menu is one column with no sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto("/")
    await page.getByRole("button", { name: "Open menu" }).click()

    const nav = page.locator("#mobile-nav")
    await expect(nav).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    )
    expect(overflow, "pixels of horizontal scroll").toBeLessThanOrEqual(0)

    // One column: every item starts at the same left edge. Measured on the
    // correct build, all of them sit at one x; with the panel's two desktop
    // columns forced onto the phone, half moved to a second x and this was
    // the assertion that saw it (a tolerance of two edges did not).
    const lefts = await nav
      .locator("a")
      .evaluateAll((links) =>
        links.filter((link) => link.getBoundingClientRect().width > 0).map((link) => Math.round(link.getBoundingClientRect().left))
      )
    expect([...new Set(lefts)], "the left edges of the menu's items").toHaveLength(1)
  })

  test("N.5 · in Spanish, the free tools land on their Spanish pages", async ({
    page,
    isMobile,
    request,
  }) => {
    await page.goto("/es")

    if (isMobile) {
      await page.getByRole("button", { name: /open menu|abrir men[uú]/i }).click()
    } else {
      await resourcesTrigger(page).click()
    }

    const scope = isMobile ? page.locator("#mobile-nav") : page
    const hrefs = await scope
      .locator('a[href*="/tools"], a[href*="/herramientas"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))
    const tools = [...new Set(hrefs)].filter((href) => href !== "/es/herramientas")

    expect(tools.length, "the four tools of «Probalo gratis»").toBeGreaterThanOrEqual(4)
    expect(tools.filter((href) => !href.startsWith("/es/herramientas/"))).toEqual([])

    for (const href of tools) {
      expect((await request.get(href)).status(), href).toBe(200)
    }
  })
})

// --- CMP.5 · the language toggle on a comparison goes to its twin ------------

test.describe("comparison pages (banco CMP.5)", () => {
  for (const [from, to] of [
    ["/compare/lexicon", "/es/comparar/lexicon"],
    ["/es/comparar/lexicon", "/compare/lexicon"],
  ] as const) {
    test(`CMP.5 · the toggle on ${from} goes to ${to}`, async ({ page }) => {
      await page.goto(from)

      const other = from.startsWith("/es") ? "en" : "es"
      await page
        .locator('[aria-label="Language toggle"]')
        .first()
        .getByRole("button", { name: other, exact: true })
        .click()

      await expect(page).toHaveURL(new RegExp(`${to.replace(/\//g, "\\/")}$`))
    })
  }
})

// --- TOOL.8 · what the energy-curve tool refuses, it explains ----------------

test.describe("the energy curve tool refuses with a reason (banco TOOL.8)", () => {
  const CASES = [
    {
      label: "a set of one track",
      file: {
        name: "one.m3u8",
        mimeType: "audio/x-mpegurl",
        buffer: Buffer.from("#EXTM3U\n#EXTINF:360,Anetha - Pressure Drop\nPressure Drop.mp3\n"),
      },
      says: /at least two tracks|al menos dos temas/,
    },
    {
      label: "a Rekordbox XML cut in half",
      file: {
        name: "cut.xml",
        mimeType: "text/xml",
        buffer: Buffer.from('<?xml version="1.0"?><DJ_PLAYLISTS><COLLECTION Entries="3"><TRACK Name="A'),
      },
      says: /couldn't read that file|No pudimos leer ese archivo/,
    },
    {
      label: "a PDF",
      file: {
        name: "set.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"),
      },
      says: /couldn't read that file|No pudimos leer ese archivo/,
    },
  ]

  for (const path of ["/tools/energy-curve", "/es/herramientas/curva-de-energia"]) {
    for (const { label, file, says } of CASES) {
      test(`TOOL.8 · ${path}, given ${label}, says why and stays usable`, async ({ page }) => {
        await page.goto(path)
        await page.setInputFiles('[data-testid="tool-file-input"]', file)

        await expect(page.getByTestId("tool-error")).toHaveText(says)
        await expect(page.getByTestId("tool-result")).toHaveCount(0)

        // "Without leaving the page half-done": the next thing still works.
        await page.getByTestId("tool-example").click()
        await expect(page.getByTestId("tool-result")).toBeVisible()
      })
    }
  }
})

// --- SEO4.1 · the first screen does not need JavaScript ----------------------

test.describe("the landing without JavaScript (banco SEO4.1)", () => {
  test.use({ javaScriptEnabled: false })

  for (const path of ["/", "/es"]) {
    test(`SEO4.1 · ${path} shows its whole hero with scripts off`, async ({ page }) => {
      await page.goto(path)

      const hero = page.locator("h1").first()
      await expect(hero).toBeVisible()

      // The defect was an opacity of 0 waiting for React: the hero was in the
      // HTML and invisible. Check the whole first screen, not only the h1.
      const hidden = await page.evaluate(() => {
        const fold = window.innerHeight
        return [...document.querySelectorAll("main *")]
          .filter((node) => {
            const box = node.getBoundingClientRect()
            // A box with no height is not on screen: the phone's closed menu
            // is a panel collapsed to 0px at opacity 0, on purpose, and the
            // first version of this test reported it as hidden hero text on
            // mobile-safari, three runs out of three.
            return (
              box.top < fold &&
              box.bottom > 0 &&
              box.width > 0 &&
              box.height > 0 &&
              (node.textContent ?? "").trim().length > 0
            )
          })
          .filter((node) => Number(getComputedStyle(node).opacity) === 0)
          .map((node) => (node.textContent ?? "").trim().slice(0, 40))
      })
      expect(hidden, "text above the fold at opacity 0").toEqual([])
    })
  }
})

// --- SEO3.1 and SEO4.2 · with the clock taken out ----------------------------
//
// Both were "automatable with work" for the same reason: written naively, each
// depends on how fast the machine is. SEO3.1 needs a choice made *before*
// hydration, and on a fast machine that window is too short to hit; SEO4.2
// needs an animation measured, and a sleep long enough to be safe on CI is a
// guess. So neither waits on time: SEO3.1 holds every JavaScript chunk at the
// network until the choice is made, and SEO4.2 waits on the opacity a section
// ends at, polled by Playwright.

/** True once React has attached to this element — the hydration signal. */
async function waitForHydration(page: Page, selector: string) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel)
      return el !== null && Object.keys(el).some((key) => key.startsWith("__react"))
    },
    selector
  )
}

test.describe("the blog filter before hydration (banco SEO3.1)", () => {
  test("SEO3.1 · a topic picked before the JavaScript arrives survives hydration", async ({ page }) => {
    // Every chunk waits here until the choice is made. Not a throttle: a
    // throttle shortens the race, this removes it.
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    // Scripts only. The same folder holds the stylesheets, and holding those
    // too left Firefox with no layout at all: the select was in the DOM with
    // no box, which Playwright reports as hidden (seen once in CI on #286).
    // The window this test needs is the JavaScript one, not the CSS one.
    await page.route(/\/_next\/static\/chunks\/.*\.js(\?.*)?$/, async (route) => {
      await gate
      await route.continue()
    })

    await page.goto("/es/blog", { waitUntil: "commit" })

    const select = page.getByTestId("blog-tag-filter")
    await expect(select).toBeVisible()

    // Nothing has hydrated: the control is the server's HTML and nothing else.
    const hydratedEarly = await select.evaluate((el) =>
      Object.keys(el).some((key) => key.startsWith("__react"))
    )
    expect(hydratedEarly, "the gate held the JavaScript back").toBe(false)

    // The least-used topic, so the filtered list is a strict subset.
    const options = await select.locator("option").evaluateAll((nodes) =>
      nodes.map((node) => ({
        value: (node as HTMLOptionElement).value,
        label: node.textContent ?? "",
      }))
    )
    const topic = options.filter((option) => option.value !== "").at(-1)
    expect(topic, "the index offers at least one topic").toBeDefined()

    const items = page.locator("main ul > li")
    const total = await items.count()
    const expected = await items
      .filter({ has: page.locator("span", { hasText: new RegExp(`^${topic!.label}$`) }) })
      .count()
    expect(expected, "the chosen topic is a strict subset").toBeLessThan(total)
    expect(expected).toBeGreaterThan(0)

    await select.selectOption(topic!.value)

    release()
    await waitForHydration(page, '[data-testid="blog-tag-filter"]')

    await expect(select, "the choice is still in the control").toHaveValue(topic!.value)
    await expect(items, "the list is filtered by it, not showing everything").toHaveCount(expected)
  })
})

test.describe("the below-the-fold reveal (banco SEO4.2)", () => {
  /** The animated sections; an eager one carries no transition at all. */
  const REVEAL = 'main div[class*="transition-[opacity,transform]"]'

  test("SEO4.2 · the hero is painted at once, the rest waits for the scroll and then appears", async ({
    page,
  }) => {
    await page.goto("/")
    await waitForHydration(page, "main h1")

    // Above the fold: born visible, nothing to animate.
    await expect(page.locator("main h1").first()).toHaveCSS("opacity", "1")

    const reveals = page.locator(REVEAL)
    expect(await reveals.count(), "the landing still has sections to reveal").toBeGreaterThan(3)

    // Hydrated and settled, and the far sections are still hidden: they did not
    // all appear at once on load.
    const last = reveals.last()
    await expect(last, "a section far down waits for the scroll").toHaveCSS("opacity", "0")

    // Scroll to it; it reveals. Polled on the state, not slept on.
    await last.scrollIntoViewIfNeeded()
    await expect(last, "reaching it reveals it").toHaveCSS("opacity", "1")
  })

  test.describe("with reduced motion", () => {
    // Found by this test, on 10/10/2026: with reduced motion on, every section
    // under the hero stayed at opacity 0 for good, scroll or no scroll — a
    // hydration mismatch in SectionReveal (see the comment there).
    test("SEO4.2 · with reduced motion nothing waits to be revealed, and nothing stays hidden", async ({ page }) => {
      // `emulateMedia` rather than `test.use({ reducedMotion })`: the option
      // did not reach `matchMedia` with the container's Chromium, and a test
      // of reduced motion that runs without it would pass for the wrong
      // reason. The check right after makes that impossible to miss.
      await page.emulateMedia({ reducedMotion: "reduce" })
      expect(
        await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches),
        "the page really sees reduced motion"
      ).toBe(true)

      await page.goto("/")
      await waitForHydration(page, "main h1")

      const reveals = page.locator(REVEAL)
      const count = await reveals.count()
      expect(count).toBeGreaterThan(3)

      // Without scrolling to any of them.
      for (let i = 0; i < count; i += 1) {
        await expect(reveals.nth(i), `section ${i + 1} is visible without a scroll`).toHaveCSS(
          "opacity",
          "1"
        )
      }
    })
  })
})

// --- TOOL.3 · nothing from the file leaves, with PostHog running --------------

/** The same small Rekordbox export `e2e/tools.spec.ts` uses, with its own names. */
const TOOL3_TRACKS = [
  ["Tool Three Opener", "Leakcheck Alpha", 122, "8A"],
  ["Tool Three Builder", "Leakcheck Bravo", 126, "9A"],
  ["Tool Three Peak", "Leakcheck Charlie", 132, "10A"],
  ["Tool Three Closer", "Leakcheck Delta", 124, "11A"],
] as const

const TOOL3_XML = `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0">
  <PRODUCT Name="rekordbox" Version="6.7.7" Company="AlphaTheta"/>
  <COLLECTION Entries="${TOOL3_TRACKS.length}">
${TOOL3_TRACKS.map(
  ([name, artist, bpm, key], index) =>
    `    <TRACK TrackID="${index + 1}" Name="${name}" Artist="${artist}" AverageBpm="${bpm}.00" Tonality="${key}" TotalTime="360"/>`
).join("\n")}
  </COLLECTION>
  <PLAYLISTS>
    <NODE Type="0" Name="ROOT" Count="1">
      <NODE Name="Tool Three Secret Set" Type="1" KeyType="0" Entries="${TOOL3_TRACKS.length}">
${TOOL3_TRACKS.map((_, index) => `        <TRACK Key="${index + 1}"/>`).join("\n")}
      </NODE>
    </NODE>
  </PLAYLISTS>
</DJ_PLAYLISTS>`

/** A request body as PostHog's SDK writes it: gzip, base64 form, or plain. */
function readableBody(body: Buffer | null): string {
  if (!body) return ""
  if (body[0] === 0x1f && body[1] === 0x8b) return gunzipSync(body).toString("utf8")
  const text = body.toString("utf8")
  try {
    return `${text} ${Buffer.from(decodeURIComponent(text.replace(/^data=/, "")), "base64").toString("utf8")}`
  } catch {
    return text
  }
}

test.describe("the energy tool with analytics on (banco TOOL.3)", () => {
  // The SDK and the page are the same code in every engine, and the user-agent
  // override below is a Chromium string. One engine answers the row.
  test.skip(({ browserName }) => browserName !== "chromium", "chromium only")

  // PostHog drops automated browsers by default (`headlesschrome` in its UA
  // list, and `navigator.webdriver`), which is right for the product and would
  // leave this test reading an empty network. So the page is made to look like
  // the browser a DJ actually has. The product's own init is not touched.
  test.use({
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  })

  test("TOOL.3 · with consent given and PostHog sending, no request carries a title, an artist or the set name", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "webdriver", { get: () => false })
      // The newer headless Chromium also announces itself in the client hints
      // (`userAgentData.brands` includes "HeadlessChrome"), and the SDK checks
      // those too. CI's pinned build does; the container's older one did not,
      // which is why the first version passed locally and failed in CI.
      Object.defineProperty(navigator, "userAgentData", {
        get: () => undefined,
        configurable: true,
      })
    })

    // The analytics host of the test build (NEXT_PUBLIC_POSTHOG_HOST in CI is
    // port 9, discard). Answered here so the SDK sees a working PostHog and
    // keeps sending, and so every body it writes can be read.
    const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "http://127.0.0.1:9"
    const events: string[] = []
    await page.route(`${posthogHost}/**`, async (route) => {
      const request = route.request()
      if (request.method() === "POST") {
        events.push(`${request.url()} ${readableBody(request.postDataBuffer())}`)
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "access-control-allow-origin": "*" },
        body: '{"status":1}',
      })
    })

    const needles = [
      ...TOOL3_TRACKS.flatMap(([name, artist]) => [name, artist]),
      "Tool Three Secret Set",
    ]
    const leaks: string[] = []
    page.on("request", (request) => {
      const haystack = `${request.url()} ${readableBody(request.postDataBuffer())}`
      for (const needle of needles) {
        if (haystack.includes(needle) || haystack.includes(encodeURIComponent(needle))) {
          leaks.push(`${needle} in ${request.method()} ${request.url()}`)
        }
      }
    })

    await page.goto("/tools/energy-curve")
    await page.getByRole("button", { name: /^(Yes, count it|Sí, contála)$/ }).click()

    await page.setInputFiles('[data-testid="tool-file-input"]', {
      name: "collection.xml",
      mimeType: "text/xml",
      buffer: Buffer.from(TOOL3_XML, "utf8"),
    })
    await expect(page.getByTestId("tool-result")).toBeVisible()

    // Not vacuous: PostHog really ran and really sent the tool's events. A
    // check for leaks over a network with no analytics on it is the check
    // e2e/tools.spec.ts already makes; this row exists for the other case.
    await expect
      .poll(() => events.some((body) => body.includes("tool_result_shown")), {
        message: "PostHog sent tool_result_shown",
        timeout: 15_000,
      })
      .toBe(true)

    expect(leaks).toEqual([])
  })
})

// --- B0212.3 · the logo's name, and <html lang> on a cookie page -------------

/**
 * Pages whose header is the logo in a link home. The marketing pages take
 * their language from the URL; each has a Spanish twin.
 */
const LOGO_PAGES: LocalizedPath[] = [
  "/",
  "/pricing",
  "/install",
  "/energy-tags",
  "/import-formats",
  "/privacy",
  "/blog",
]

test.describe("accessibility details from the 02/12 run (banco B0212.3)", () => {
  for (const locale of ["en", "es"] as const) {
    test(`B0212.3 · the logo link says «${LOGO_HOME_LABEL[locale]}» on every ${locale} page`, async ({
      page,
    }) => {
      for (const path of LOGO_PAGES) {
        const url = localizedPath(path, locale)
        await page.goto(url)
        // The link whose content is the logo's mark, wherever the header puts it.
        const logo = page.locator('a:has(svg[aria-label="EnergyCurve mark"])').first()
        await expect(logo, url).toHaveAccessibleName(LOGO_HOME_LABEL[locale])
      }
    })
  }

  for (const [cookie, lang] of [
    ["es", "es"],
    [null, "en"],
  ] as const) {
    test(`B0212.3 · /login ${cookie ? "with the Spanish cookie" : "with no cookie"} declares lang="${lang}"`, async ({
      page,
      context,
      baseURL,
    }) => {
      // /login has no Spanish URL: it renders in the cookie's language under
      // the English root layout, which serves lang="en". The dashboard does the
      // same and is behind a login; tests/a11y-copy-b0212.test.ts holds it to
      // the same component.
      if (cookie) {
        await context.addCookies([{ name: "energycurve_locale", value: cookie, url: baseURL ?? "" }])
      }
      await page.goto("/login")

      expect(await isSetupRequiredScreen(page), LOGIN_NOT_CONFIGURED).toBe(false)
      await expect(page.locator("html")).toHaveAttribute("lang", lang)
    })
  }
})

// --- COPY.1 · the PRO+ card in B2B -------------------------------------------

test.describe("the PRO+ card (banco COPY.1)", () => {
  const B2B = {
    en: "share a set with other DJs — they suggest changes and reorder it by turns",
    es: "compartí un set con otros DJs — sugieren cambios y lo reordenan por turnos",
  }
  // No leading \b: the badge sits right after the bullet's last word, so the
  // text reads «…need a planSoon».
  const SOON = { en: /Soon\b/, es: /Pronto\b/ }

  for (const locale of ["en", "es"] as const) {
    test(`COPY.1 · ${localizedPath("/pricing", locale)}: B2B is sold as shipped, no card says soon, nothing overflows`, async ({
      page,
    }) => {
      await page.goto(localizedPath("/pricing", locale))

      // A plan card: a section with the plan's h2 on top and its bullets.
      const cards = page.locator("section:has(> div > h2):has(> ul)")
      const proPlus = cards.filter({ has: page.getByRole("heading", { level: 2, name: "PRO+" }) })
      await expect(proPlus).toHaveCount(1)

      const b2b = proPlus.locator("li").filter({ hasText: B2B[locale] })
      await expect(b2b).toHaveCount(1)
      await expect(b2b).not.toContainText(SOON[locale])

      // Every plan card: the plans are all live, so none may say soon.
      await expect(cards).toHaveCount(3)
      for (let i = 0; i < 3; i += 1) {
        await expect(cards.nth(i), `card ${i + 1}`).not.toContainText(SOON[locale])
      }

      // The long bullet on a phone (mobile-safari runs this at 393 px).
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      )
      expect(overflow, "no sideways scroll").toBeLessThanOrEqual(0)
    })
  }
})

// --- Structured data and headers, as served ----------------------------------

/** Every JSON-LD node the page ships, flattened out of its `@graph`. */
async function jsonLdNodes(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents()
  return blocks.flatMap((text) => {
    const parsed = JSON.parse(text) as Record<string, unknown>
    return (parsed["@graph"] as Record<string, unknown>[] | undefined) ?? [parsed]
  })
}

test.describe("what the server sends, read once (banco L19.3, B0212.6, REM.1)", () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "Markup and headers, not rendering: one engine reads them.")
  })

  test("L19.3 · the home page names the site in a WebSite node, and /es does not repeat it", async ({
    page,
  }) => {
    await page.goto("/")
    const website = (await jsonLdNodes(page)).filter((node) => node["@type"] === "WebSite")
    expect(website).toHaveLength(1)
    expect(website[0]).toMatchObject({ name: "EnergyCurve", alternateName: "EnergyCurve DJ" })

    await page.goto("/es")
    expect((await jsonLdNodes(page)).some((node) => node["@type"] === "WebSite")).toBe(false)
  })

  for (const path of ["/energy-tags", "/import-formats"] as const) {
    for (const locale of ["en", "es"] as const) {
      test(`B0212.6 · ${localizedPath(path, locale)}: the TechArticle has an author and a publication date`, async ({
        page,
      }) => {
        await page.goto(localizedPath(path, locale))
        const article = (await jsonLdNodes(page)).find((node) => node["@type"] === "TechArticle")

        expect(article, "a TechArticle").toBeDefined()
        expect((article!.author as Record<string, unknown> | undefined)?.["@type"]).toBe("Organization")
        expect(article!.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      })
    }
  }

  for (const url of ["/glossary/breakdown", "/es/glosario/breakdown"]) {
    test(`B0212.6 · ${url}: the DefinedTerm carries no inLanguage, its set does`, async ({ page }) => {
      await page.goto(url)
      const nodes = await jsonLdNodes(page)
      const term = nodes.find((node) => node["@type"] === "DefinedTerm")

      expect(term, "a DefinedTerm").toBeDefined()
      expect(term).not.toHaveProperty("inLanguage")
      const set = term!.inDefinedTermSet as Record<string, unknown> | undefined
      expect(set?.["@type"]).toBe("DefinedTermSet")
    })
  }

  test("REM.1 · the document comes with the reporting CSP and its Reporting-Endpoints", async ({
    request,
  }) => {
    const response = await request.get("/")
    const headers = response.headers()
    const policy = headers["content-security-policy-report-only"] ?? ""

    expect(policy).toMatch(/report-uri \/api\/csp-report(;|$)/)
    const group = policy.match(/report-to ([\w-]+)/)?.[1]
    expect(group, "a report-to group").toBeDefined()
    expect(headers["reporting-endpoints"]).toBe(`${group}="/api/csp-report"`)
  })
})

// --- L21.6 · the inbound-link census, over the build -------------------------

test.describe("the inbound-link census (banco L21.6)", () => {
  test("L21.6 · every page in the sitemap is linked from another page, and the Spanish guide from eight", async ({
    request,
    browserName,
  }) => {
    test.skip(browserName !== "chromium", "Server HTML only: no browser renders anything here.")
    test.setTimeout(120_000)

    // The method of scripts/inbound-links.mjs and docs/seo/enlazado-interno-2026-10.md:
    // the sitemap, every page in it as the server sends it (no JavaScript),
    // and for each internal path the DISTINCT pages that carry an <a href> to it.
    const normalise = (href: string): string | null => {
      try {
        const url = new URL(href, "http://local.invalid")
        if (url.hostname !== "local.invalid" && url.hostname !== "energycurve.app") return null
        return url.pathname.replace(/\/$/, "") || "/"
      } catch {
        return null
      }
    }

    const sitemap = await (await request.get("/sitemap.xml")).text()
    const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => new URL(match[1]).pathname.replace(/\/$/, "") || "/"
    )
    expect(pages.length, "the sitemap lists the site").toBeGreaterThanOrEqual(116)

    const inbound = new Map<string, Set<string>>()
    for (const page of pages) {
      const response = await request.get(page)
      expect(response.status(), page).toBe(200)
      const body = (await response.text()).replace(/<script[\s\S]*?<\/script>/g, "")

      for (const match of body.matchAll(/<a\b[^>]*href="([^"#?]+)[^"]*"/g)) {
        const target = normalise(match[1])
        // A page's link to itself (its own nav entry) is not an inbound link.
        if (target && target !== page) {
          if (!inbound.has(target)) inbound.set(target, new Set())
          inbound.get(target)!.add(page)
        }
      }
    }

    const orphans = pages.filter((page) => (inbound.get(page)?.size ?? 0) === 0)
    expect(orphans, "pages no other page links to").toEqual([])

    // Lote 21, task 4: five Spanish articles link the pillar guide in their
    // body, which took it from 3 inbound pages to 8.
    expect(
      inbound.get("/es/guia/curva-de-energia-en-un-set-de-dj")?.size ?? 0
    ).toBeGreaterThanOrEqual(8)

    // Weakly linked pages are reported, not failed: a new article starts with
    // few links on purpose, and the document says which one is justified.
    const weak = pages.filter((page) => (inbound.get(page)?.size ?? 0) <= 2)
    test.info().annotations.push({ type: "pages with 1 or 2 inbound links", description: weak.join(", ") || "none" })
  })
})
