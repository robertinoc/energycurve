import { describe, expect, it } from "vitest"

import {
  orderSpentQuota,
  quotaAfterOrder,
} from "@/lib/smart-order/quota-countdown"

/**
 * The live AI-ordering counter (A2). It must move exactly when the server
 * charges — a fresh Claude order — and stay put otherwise.
 */
describe("orderSpentQuota", () => {
  it("is true only for a fresh Claude order (claude + a start event)", () => {
    expect(orderSpentQuota("claude", true)).toBe(true)
  })

  it("is false for a cache hit (claude, but no start event)", () => {
    expect(orderSpentQuota("claude", false)).toBe(false)
  })

  it("is false for a heuristic fallback, charged or not", () => {
    expect(orderSpentQuota("fallback", true)).toBe(false)
    expect(orderSpentQuota("fallback", false)).toBe(false)
  })
})

describe("quotaAfterOrder", () => {
  it("decrements the remaining count when one was spent", () => {
    expect(quotaAfterOrder({ remaining: 1, limit: 1 }, true)).toEqual({
      remaining: 0,
      limit: 1,
    })
    expect(quotaAfterOrder({ remaining: 3, limit: 3 }, true)).toEqual({
      remaining: 2,
      limit: 3,
    })
  })

  it("leaves the count alone when nothing was spent", () => {
    expect(quotaAfterOrder({ remaining: 1, limit: 1 }, false)).toEqual({
      remaining: 1,
      limit: 1,
    })
  })

  it("never goes below zero", () => {
    expect(quotaAfterOrder({ remaining: 0, limit: 1 }, true)).toEqual({
      remaining: 0,
      limit: 1,
    })
  })

  it("leaves an unlimited plan (null remaining) untouched", () => {
    expect(quotaAfterOrder({ remaining: null, limit: null }, true)).toEqual({
      remaining: null,
      limit: null,
    })
  })

  it("passes an absent quota through", () => {
    expect(quotaAfterOrder(undefined, true)).toBeUndefined()
  })
})
