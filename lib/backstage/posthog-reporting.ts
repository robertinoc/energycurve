import "server-only"

import {
  buildMetric,
  buildRetention,
  zeroFillSeries,
  PERIOD_CONFIG,
  type AnalyticsPeriod,
  type BackstageAnalyticsSummary,
} from "@/lib/backstage/analytics"
import { TOOLS, type ToolUsage } from "@/lib/backstage/acquisition"
import {
  WALL_EVENTS,
  WALL_FUNNEL_DAYS,
  type WallEventName,
  type WallEvents,
} from "@/lib/backstage/wall-funnel"
import { logError } from "@/lib/observability/logger"

/**
 * PostHog Query API client for the backstage Analytics tab. Uses a
 * Personal API Key (read scope) — a private credential, unlike the public
 * NEXT_PUBLIC_POSTHOG_KEY that feeds event ingestion. Never expose it to
 * the browser; this module is the StageLink umami-reporting.ts equivalent.
 */

const PRODUCT_EVENTS_SQL =
  "('signup', 'playlist_created', 'analysis_started', 'analysis_completed')"

/**
 * An analysis somebody asked for. A first import runs one by itself
 * (`auto: true`), and counting those would read as more use. Older events have
 * no property and were all asked for.
 */
const REQUESTED_SQL = "coalesce(toString(properties.auto), '') != 'true'"

/**
 * "Active user" = a distinct id that fired a product event or viewed a
 * dashboard page. Plain marketing pageviews (anonymous visitors on the
 * landing page) don't count.
 */
const ACTIVE_CONDITION_SQL = `(event IN ${PRODUCT_EVENTS_SQL} OR (event = '$pageview' AND toString(properties.$pathname) LIKE '/dashboard%'))`

interface PostHogReportingConfig {
  apiHost: string
  projectId: string
  personalApiKey: string
}

function getConfig(): PostHogReportingConfig | null {
  const personalApiKey = process.env.POSTHOG_PERSONAL_API_KEY
  const projectId = process.env.POSTHOG_PROJECT_ID

  if (!personalApiKey || !projectId) {
    return null
  }

  return {
    apiHost: process.env.POSTHOG_API_HOST ?? "https://us.posthog.com",
    projectId,
    personalApiKey,
  }
}

export function isPostHogReportingConfigured(): boolean {
  return getConfig() !== null
}

export class PostHogUpstreamError extends Error {}

async function runHogQLQuery(
  config: PostHogReportingConfig,
  query: string
): Promise<unknown[][]> {
  const response = await fetch(
    `${config.apiHost}/api/projects/${config.projectId}/query/`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.personalApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
      cache: "no-store",
    }
  )

  if (!response.ok) {
    const body = await response.text().catch(() => "")

    throw new PostHogUpstreamError(
      `PostHog query failed (${response.status}): ${body.slice(0, 300)}`
    )
  }

  const payload = (await response.json()) as { results?: unknown[][] }

  return payload.results ?? []
}

function windowConditions(period: AnalyticsPeriod) {
  const { unit, amount } = PERIOD_CONFIG[period]
  const current = `timestamp >= now() - INTERVAL ${amount} ${unit}`
  const previous = `timestamp >= now() - INTERVAL ${amount * 2} ${unit} AND timestamp < now() - INTERVAL ${amount} ${unit}`

  return { current, previous, scope: `timestamp >= now() - INTERVAL ${amount * 2} ${unit}` }
}

function toNumber(value: unknown): number {
  const parsed = Number(value)

  return Number.isFinite(parsed) ? parsed : 0
}

export async function getBackstageAnalyticsSummary(
  period: AnalyticsPeriod
): Promise<BackstageAnalyticsSummary> {
  const config = getConfig()

  if (!config) {
    throw new PostHogUpstreamError("PostHog reporting is not configured.")
  }

  const { current, previous, scope } = windowConditions(period)
  const { bucketSql, amount, unit } = PERIOD_CONFIG[period]

  const summaryQuery = `
    SELECT
      uniqIf(distinct_id, ${ACTIVE_CONDITION_SQL} AND ${current}) AS active_current,
      uniqIf(distinct_id, ${ACTIVE_CONDITION_SQL} AND ${previous}) AS active_previous,
      countIf(event = 'signup' AND ${current}) AS signups_current,
      countIf(event = 'signup' AND ${previous}) AS signups_previous,
      countIf(event = 'analysis_completed' AND ${REQUESTED_SQL} AND ${current}) AS analyses_current,
      countIf(event = 'analysis_completed' AND ${REQUESTED_SQL} AND ${previous}) AS analyses_previous,
      countIf(event = 'playlist_created' AND ${current}) AS playlists_current,
      countIf(event = 'playlist_created' AND ${previous}) AS playlists_previous
    FROM events
    WHERE ${scope}
  `

  // Retention needs per-user membership in both windows, which the aggregate above
  // can't express: uniq() over a union tells you how many distinct people appeared,
  // not which of them appeared twice. Hence the grouped subquery. It reads the same
  // two windows as the summary — no third window, so nothing here can be turned
  // into a trend line out of two data points.
  const retentionQuery = `
    SELECT
      countIf(in_current = 1 AND in_previous = 1) AS returning_users,
      countIf(in_previous = 1) AS prior_active_users
    FROM (
      SELECT
        distinct_id,
        maxIf(1, ${ACTIVE_CONDITION_SQL} AND ${current}) AS in_current,
        maxIf(1, ${ACTIVE_CONDITION_SQL} AND ${previous}) AS in_previous
      FROM events
      WHERE ${scope}
      GROUP BY distinct_id
    )
  `

  // One multi-column pass over the current window feeds both the main
  // chart (analyses) and the per-metric sparklines on the KPI tiles.
  const seriesQuery = `
    SELECT
      ${bucketSql}(timestamp) AS bucket,
      uniqIf(distinct_id, ${ACTIVE_CONDITION_SQL}) AS active,
      countIf(event = 'signup') AS signups,
      countIf(event = 'analysis_completed' AND ${REQUESTED_SQL}) AS analyses,
      countIf(event = 'playlist_created') AS playlists
    FROM events
    WHERE timestamp >= now() - INTERVAL ${amount} ${unit}
    GROUP BY bucket
    ORDER BY bucket
  `

  try {
    const [summaryRows, seriesRows, retentionRows] = await Promise.all([
      runHogQLQuery(config, summaryQuery),
      runHogQLQuery(config, seriesQuery),
      runHogQLQuery(config, retentionQuery),
    ])

    const row = summaryRows[0] ?? []
    const retentionRow = retentionRows[0] ?? []

    const filledColumn = (columnIndex: number) =>
      zeroFillSeries(
        seriesRows.map((seriesRow) => ({
          bucket: String(seriesRow[0] ?? ""),
          value: toNumber(seriesRow[columnIndex]),
        })),
        period
      )

    const analysesSeries = filledColumn(3)
    const sparkOf = (points: ReturnType<typeof filledColumn>) =>
      points.map((point) => point.value)

    return {
      period,
      activeUsers: buildMetric(
        toNumber(row[0]),
        toNumber(row[1]),
        sparkOf(filledColumn(1))
      ),
      signups: buildMetric(
        toNumber(row[2]),
        toNumber(row[3]),
        sparkOf(filledColumn(2))
      ),
      analysesCompleted: buildMetric(
        toNumber(row[4]),
        toNumber(row[5]),
        sparkOf(analysesSeries)
      ),
      playlistsCreated: buildMetric(
        toNumber(row[6]),
        toNumber(row[7]),
        sparkOf(filledColumn(4))
      ),
      retention: buildRetention(
        toNumber(retentionRow[0]),
        toNumber(retentionRow[1]),
        toNumber(row[4]),
        toNumber(row[0])
      ),
      series: analysesSeries,
    }
  } catch (error) {
    if (error instanceof PostHogUpstreamError) {
      throw error
    }

    logError("backstage.posthog_query_failed", error, { period })
    throw new PostHogUpstreamError(
      error instanceof Error ? error.message : "PostHog query failed."
    )
  }
}

/**
 * Read-side enrichment for the Users table: last geoip country and the first
 * visit PostHog saw per identified person. Keyed by profile id (the distinct
 * id once the dashboard identify() has run). Fails open to an empty map:
 * the Users table must render without PostHog.
 *
 * Grouped by person_id, not distinct_id: the pageviews that carry the
 * referrer and the utm params happen BEFORE identify(), under an anonymous
 * device id, and the person is what ties the two together. The person's own
 * $initial_* properties win when they exist; otherwise the earliest utm /
 * external referrer seen on any of the person's events stands in — posthog-js
 * runs as identified_only here, so many persons never get $initial_* at all.
 */
export interface BackstagePersonFactsRow {
  countryCode: string | null
  utmSource: string | null
  referrerDomain: string | null
}

const UUID_LIKE = "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$"

function cleanFact(value: unknown): string | null {
  const text = String(value ?? "").trim()

  return text === "" || text === "null" ? null : text
}

/**
 * One row per PostHog person. A HogQL query without a LIMIT returns 100 rows
 * (https://posthog.com/docs/api/queries), which is how the Country and Source
 * columns came out short past the hundredth account.
 */
export const PERSON_FACTS_ROW_LIMIT = 10_000

export interface BackstagePersonFacts {
  facts: Map<string, BackstagePersonFactsRow>
  /** The limit was reached: the people seen longest ago are missing. */
  truncated: boolean
}

export async function fetchBackstagePersonFacts(): Promise<BackstagePersonFacts> {
  const config = getConfig()
  const facts = new Map<string, BackstagePersonFactsRow>()

  if (!config) {
    return { facts, truncated: false }
  }

  // '$direct' is "no referrer when the SDK booted", which with consent-gated
  // init often just means "accepted the banner mid-visit" — so a real external
  // referrer from any event outranks it, and our own domain never counts.
  const query = `
    SELECT
      groupUniqArrayIf(distinct_id, match(distinct_id, '${UUID_LIKE}')) AS profile_ids,
      argMaxIf(
        toString(properties.$geoip_country_code),
        timestamp,
        isNotNull(properties.$geoip_country_code)
      ) AS country,
      coalesce(
        anyIf(
          toString(person.properties.$initial_utm_source),
          isNotNull(person.properties.$initial_utm_source)
        ),
        argMinIf(
          toString(properties.utm_source),
          timestamp,
          isNotNull(properties.utm_source) AND toString(properties.utm_source) != ''
        )
      ) AS utm_source,
      coalesce(
        anyIf(
          toString(person.properties.$initial_referring_domain),
          isNotNull(person.properties.$initial_referring_domain)
            AND toString(person.properties.$initial_referring_domain) NOT IN ('$direct', '')
        ),
        argMinIf(
          toString(properties.$referring_domain),
          timestamp,
          isNotNull(properties.$referring_domain)
            AND toString(properties.$referring_domain) NOT IN ('$direct', '')
            AND toString(properties.$referring_domain) NOT ILIKE '%energycurve%'
        ),
        anyIf(
          toString(person.properties.$initial_referring_domain),
          toString(person.properties.$initial_referring_domain) = '$direct'
        )
      ) AS referrer
    FROM events
    WHERE timestamp >= now() - INTERVAL 365 DAY
    GROUP BY person_id
    HAVING length(profile_ids) > 0
    ORDER BY max(timestamp) DESC
    LIMIT ${PERSON_FACTS_ROW_LIMIT}
  `

  let truncated = false

  try {
    const rows = await runHogQLQuery(config, query)
    truncated = rows.length >= PERSON_FACTS_ROW_LIMIT

    for (const row of rows) {
      const ids = Array.isArray(row[0]) ? row[0].map((id) => String(id)) : []
      const country = cleanFact(row[1])?.toUpperCase() ?? null
      const fact: BackstagePersonFactsRow = {
        countryCode: country && /^[A-Z]{2}$/.test(country) ? country : null,
        utmSource: cleanFact(row[2]),
        referrerDomain: cleanFact(row[3]),
      }

      // Rarely a merged person carries two profile ids; both get the facts.
      for (const id of ids) {
        facts.set(id, fact)
      }
    }
  } catch (error) {
    logError("backstage.person_facts_failed", error, {})
  }

  return { facts, truncated }
}

/** Tool events that mean somebody used a tool (not "clicked sign up" on it). */
const TOOL_USE_EVENTS_SQL =
  "('tool_file_loaded', 'tool_example_loaded', 'tool_result_shown', 'camelot_key_selected', 'compatibility_checked')"

export const TOOL_USAGE_WINDOW_DAYS = 90

/**
 * The free tools as a bridge (lote 20, task 6): people who used each tool in
 * the window, and of them, how many have a `signup` event **after** their first
 * use. After, not because of — nothing here can tell whether the tool is why.
 *
 * Counted over PostHog persons, which exist only for visitors who accepted
 * analytics, and the signup is only tied to the tool use if the person was
 * identified on the dashboard with consent. Both numbers are therefore lower
 * bounds over a subset, and the UI says so. The energy-curve tool's events
 * carry no `tool` property (it predates the others), so an event without one
 * is the energy curve.
 *
 * Returns null when reporting is not configured or the query fails: the
 * section then says it has no usage data, rather than showing zeros.
 */
export async function fetchToolUsage(): Promise<ToolUsage | null> {
  const config = getConfig()

  if (!config) {
    return null
  }

  const query = `
    SELECT t.tool, count() AS users, countIf(s.signed_at > t.first_use) AS signed_up_after
    FROM (
      SELECT
        person_id,
        if(
          toString(properties.tool) IN ('camelot_wheel', 'key_bpm', 'playlist_converter'),
          toString(properties.tool),
          'energy_curve'
        ) AS tool,
        min(timestamp) AS first_use
      FROM events
      WHERE event IN ${TOOL_USE_EVENTS_SQL}
        AND timestamp >= now() - INTERVAL ${TOOL_USAGE_WINDOW_DAYS} DAY
      GROUP BY person_id, tool
    ) AS t
    LEFT JOIN (
      SELECT person_id, min(timestamp) AS signed_at
      FROM events
      WHERE event = 'signup'
      GROUP BY person_id
    ) AS s ON t.person_id = s.person_id
    GROUP BY t.tool
  `

  try {
    const rows = await runHogQLQuery(config, query)
    const byTool = new Map(rows.map((row) => [String(row[0]), row]))

    return {
      windowDays: TOOL_USAGE_WINDOW_DAYS,
      rows: TOOLS.map((tool) => ({
        tool,
        users: toNumber(byTool.get(tool)?.[1]),
        signedUpAfter: toNumber(byTool.get(tool)?.[2]),
      })),
    }
  } catch (error) {
    logError("backstage.tool_usage_failed", error, {})

    return null
  }
}

export interface MonthlyCheckouts {
  /** `YYYY-MM`, UTC. */
  month: string
  started: number
  accounts: number
  otherServerEvents: number
}

/**
 * `checkout_started` by UTC month, for the year snapshot.
 *
 * It also counts the other events only our server sends. Without them a month
 * with no checkout and a month PostHog wasn't receiving look the same, and the
 * snapshot must not print a zero for the second.
 *
 * Aggregates only: no distinct id leaves the query. Null when reporting is not
 * configured or the query fails, never zeros.
 */
export async function fetchMonthlyCheckouts(
  year: number
): Promise<MonthlyCheckouts[] | null> {
  const config = getConfig()

  if (!config) {
    return null
  }

  const query = `
    SELECT
      formatDateTime(toTimeZone(timestamp, 'UTC'), '%Y-%m') AS month,
      countIf(event = 'checkout_started') AS started,
      uniqIf(distinct_id, event = 'checkout_started') AS accounts,
      countIf(event != 'checkout_started') AS other_server_events
    FROM events
    WHERE (event = 'checkout_started' OR event IN ${PRODUCT_EVENTS_SQL})
      AND timestamp >= toDateTime('${year}-01-01 00:00:00', 'UTC')
      AND timestamp < toDateTime('${year + 1}-01-01 00:00:00', 'UTC')
    GROUP BY month
    ORDER BY month
  `

  try {
    const rows = await runHogQLQuery(config, query)

    return rows.map((row) => ({
      month: String(row[0]),
      started: toNumber(row[1]),
      accounts: toNumber(row[2]),
      otherServerEvents: toNumber(row[3]),
    }))
  } catch (error) {
    logError("backstage.monthly_checkouts_failed", error, { year })

    return null
  }
}

/** A HogQL query without a LIMIT returns 100 rows; this one says its own. */
export const WALL_EVENT_ROW_LIMIT = 10_000

/**
 * Sales wall and checkout events, one row per account × event × wall, over the
 * last year (the per-account trail) with the funnel window counted apart.
 * Null when reporting is not configured or the query fails, never zeros.
 */
export async function fetchWallEvents(): Promise<WallEvents | null> {
  const config = getConfig()

  if (!config) {
    return null
  }

  const inWindow = `timestamp >= now() - INTERVAL ${WALL_FUNNEL_DAYS} DAY`
  const utc = (expression: string) =>
    `formatDateTime(toTimeZone(${expression}, 'UTC'), '%Y-%m-%dT%H:%i:%SZ')`
  const query = `
    SELECT
      distinct_id,
      event,
      toString(properties.wall) AS wall,
      toString(properties.capability) AS capability,
      ${utc("min(timestamp)")} AS first_at,
      ${utc("max(timestamp)")} AS last_at,
      countIf(${inWindow}) AS window_count,
      ${utc(`minIf(timestamp, ${inWindow})`)} AS window_first_at
    FROM events
    WHERE event IN (${WALL_EVENTS.map((event) => `'${event}'`).join(", ")})
      AND match(distinct_id, '${UUID_LIKE}')
      AND timestamp >= now() - INTERVAL 365 DAY
    GROUP BY distinct_id, event, wall, capability
    ORDER BY last_at DESC
    LIMIT ${WALL_EVENT_ROW_LIMIT}
  `

  try {
    const rows = await runHogQLQuery(config, query)

    return {
      truncated: rows.length >= WALL_EVENT_ROW_LIMIT,
      rows: rows.map((row) => {
        const windowCount = toNumber(row[6])

        return {
          profileId: String(row[0]),
          event: String(row[1]) as WallEventName,
          wall: cleanFact(row[2]),
          capability: cleanFact(row[3]),
          firstAt: String(row[4]),
          lastAt: String(row[5]),
          windowCount,
          // With nothing in the window minIf returns the epoch, not null.
          windowFirstAt: windowCount > 0 ? String(row[7]) : null,
        }
      }),
    }
  } catch (error) {
    logError("backstage.wall_events_failed", error, {})

    return null
  }
}
