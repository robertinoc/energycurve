import { describe, expect, it } from "vitest"

import { SALES_WALL_COPY } from "@/lib/content/sales-wall-copy"

/**
 * Banco MUROS.2, the half `e2e/sales-walls.auth.spec.ts` doesn't read: under
 * «PRO gives you 3 AI orderings a month», the wall also says PRO+ has no limit
 * and that nothing already ordered is taken away. The e2e asserts the title,
 * the badge and the route; this holds the rest of the sentence, in both
 * languages.
 */
describe("the FREE AI-ordering wall says the rest (banco MUROS.2)", () => {
  it("names PRO+ as unlimited", () => {
    expect(SALES_WALL_COPY.aiMoreOnProBody.en).toContain("PRO+ has no limit")
    expect(SALES_WALL_COPY.aiMoreOnProBody.es).toContain("PRO+ no tiene límite")
  })

  it("says what's already ordered, and the fixes by hand, stay as they are", () => {
    expect(SALES_WALL_COPY.aiMoreOnProBody.en).toContain(
      "Whatever you've ordered stays as it is, and the fixes and moving tracks by hand work exactly the same.",
    )
    expect(SALES_WALL_COPY.aiMoreOnProBody.es).toContain(
      "Lo que ya ordenaste queda como está, y los arreglos y mover temas a mano funcionan igual.",
    )
  })
})
