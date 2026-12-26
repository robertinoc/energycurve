/**
 * Types for what `scripts/uptime-check.mjs` exports to the test suite. Plain ESM
 * for the same reason as the other scripts: the workflow runs it with bare `node`.
 */

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>
type Env = Record<string, string | undefined>
type Log = (line: string) => void
type Check = { ok: boolean; reason: string }
type Alert = { subject: string; text: string }

export const HEALTH_URL: string
export const TIMEOUT_MS: number
export const RECHECK_DELAY_MS: number
export const REMINDER_EVERY: number
export const MAIL_ENV: string[]

export function checkHealth(options?: {
  fetchImpl?: FetchLike
  url?: string
  timeoutMs?: number
}): Promise<Check>
export function failureStreak(conclusions: Array<string | null>): number
export function shouldAlert(previousFailures: number | null): boolean
export function readPreviousFailures(options?: {
  fetchImpl?: FetchLike
  env?: Env
}): Promise<number | null>
export function buildAlert(options: {
  reasons: string[]
  previousFailures: number | null
  now: Date
  runUrl: string | null
  test?: boolean
}): Alert
export function parseRecipients(value: string | undefined): string[]
export function sendAlert(
  alert: Alert,
  options?: { fetchImpl?: FetchLike; env?: Env; log?: Log }
): Promise<boolean>
export function run(options?: {
  argv?: string[]
  env?: Env
  fetchImpl?: FetchLike
  sleep?: (ms: number) => Promise<void>
  now?: () => Date
  log?: Log
}): Promise<number>
