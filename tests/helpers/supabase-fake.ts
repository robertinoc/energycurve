/**
 * A small in-memory stand-in for the PostgREST query builder.
 *
 * It **applies the filters** rather than recording them. That distinction is the
 * whole point: a fake that only remembers which `.eq()` calls were made can be
 * satisfied by a function that filters on the wrong column, or that filters one
 * query and forgets the next. A fake that actually returns rows will hand a
 * forgotten filter straight back to the caller, and the assertion that a stranger
 * cannot read a playlist then means what it says.
 *
 * Scope is deliberately the subset `services/` uses. Anything outside it throws
 * loudly instead of quietly returning nothing, because a silent no-op here would
 * read as a passing test.
 */

/**
 * What one response can carry, matching `max_rows` in `supabase/config.toml`
 * and PostgREST's own default. Exported so a test can seed past it on purpose.
 */
export const MAX_ROWS_PER_RESPONSE = 1000

/**
 * The longest `in()` list the fake lets through: the largest that passed when
 * probed against the dev project on 02/10/2026 (`tests/perf/scale.perf.ts`,
 * docs/qa/carga-2026-10.md). 350 ids worked; 400 failed with `fetch failed`,
 * because PostgREST carries the list in the URL of a GET.
 *
 * Before this the fake took any list, so a service filtering by every playlist
 * a user owns passed every test and failed for a real user with 400 playlists —
 * the dashboard threw and the data export delivered zero tracks. The edge is
 * somewhere between 350 and 400; the fake fails above the last number known to
 * pass, which is the side that cannot let a real failure through.
 */
export const MAX_IN_LIST = 350

export type Row = Record<string, unknown>
export type Tables = Record<string, Row[]>

export interface FakeSupabase {
  from: (table: string) => Builder
  /**
   * The stored procedures, with the same semantics as the SQL.
   *
   * `consume_rate_limit` matters most: it returns the new count, or **null when
   * the limit is already reached**, because the refusal in the real function is
   * the `on conflict … where` not firing and therefore returning no row. A fake
   * that returned the count and left the comparison to the caller would let a
   * test pass against a limiter that reads the number and decides in JS — which
   * is exactly the read-then-write race the SQL exists to avoid.
   */
  rpc: (
    name: "consume_rate_limit",
    args: { p_key: string; p_window_start: string; p_limit: number }
  ) => Promise<{ data: number | null; error: unknown }>
  /** Every statement that ran, in order. For asserting what did *not* happen. */
  readonly log: Statement[]
  /** Live view of the data, so a test can assert on what a write left behind. */
  readonly tables: Tables
  /** Forces the next statement against `table` to fail, to exercise error paths. */
  failNext: (table: string, message: string) => void
}

export interface Statement {
  table: string
  op: "select" | "insert" | "update" | "delete" | "upsert"
  filters: Array<[string, string, unknown]>
  rowsTouched: number
  /**
   * Rows that actually came back in the body. Equal to `rowsTouched` for an
   * ordinary read, and **zero** for a `head: true` count — which is how a test
   * can tell "asked the database to count" from "fetched everything and
   * counted it in JavaScript".
   */
  rowsReturned: number
}

type Filter = [
  column: string,
  op: "eq" | "in" | "neq" | "is" | "gte" | "lte" | "lt" | "gt" | "not-is" | "or",
  value: unknown,
]

/**
 * `.or("musical_key.is.null,musical_key_source.eq.detected")`, read the way
 * PostgREST reads it: comma-separated `column.operator.value` terms, any of
 * which may match. Only `is.null` and `eq` are implemented, because those are
 * the forms the services use; anything else throws rather than matching
 * everything. `is.null` matches an absent column too, as SQL's NULL would.
 */
function parseOr(expression: string): Array<(row: Row) => boolean> {
  return expression.split(",").map((term) => {
    const [column, operator, ...rest] = term.split(".")
    const value = rest.join(".")

    if (operator === "is" && value === "null") {
      return (row: Row) => row[column] === null || row[column] === undefined
    }

    if (operator === "eq") {
      return (row: Row) => row[column] === value
    }

    throw new Error(`supabase-fake: .or() term "${term}" is not implemented`)
  })
}

function matches(row: Row, filters: Filter[]): boolean {
  return filters.every(([column, op, value]) => {
    const actual = row[column]
    if (op === "eq") return actual === value
    if (op === "neq") return actual !== value
    if (op === "is") return actual === value
    if (op === "in") return (value as unknown[]).includes(actual)
    if (op === "gte") return (actual as number) >= (value as number)
    if (op === "lte") return (actual as number) <= (value as number)
    // Dates arrive as ISO strings, which compare correctly lexicographically —
    // which is the whole reason the retention sweep can filter on them at all.
    if (op === "lt") return (actual as number) < (value as number)
    if (op === "gt") return (actual as number) > (value as number)
    if (op === "not-is") return actual !== value
    if (op === "or") {
      return (value as Array<(row: Row) => boolean>).some((test) => test(row))
    }
    return false
  })
}

class Builder implements PromiseLike<{ data: unknown; error: unknown }> {
  private filters: Filter[] = []
  private op: Statement["op"] = "select"
  private payload: Row | Row[] | null = null
  private conflictColumn = "id"
  private single_ = false
  private maybe = false
  private wantsReturn = true
  /** Every `.order()` in call order: the first is the primary key of the sort. */
  private orderBy: Array<{ column: string; ascending: boolean }> = []
  /** Embedded `<table>(count)` asked for in the select list. */
  private embeddedCounts: string[] = []
  private limitTo: number | null = null
  private rangeFrom: number | null = null
  private rangeTo: number | null = null
  private headOnly = false
  /** True when the caller asked for `count`, so the total rides along. */
  private wantsCount = false

  constructor(
    private readonly table: string,
    private readonly db: Tables,
    private readonly log: Statement[],
    private readonly failures: Map<string, string>,
    private readonly missingColumns: Record<string, readonly string[]> = {}
  ) {}

  /**
   * A column this table doesn't have yet — a migration not run. PostgREST
   * answers PGRST204 when a write names it, and 42703 when a filter does.
   */
  private missingColumnError(): { code: string; message: string } | null {
    const missing = this.missingColumns[this.table] ?? []
    const payloads = Array.isArray(this.payload)
      ? this.payload
      : this.payload
        ? [this.payload]
        : []

    for (const column of missing) {
      if (payloads.some((row) => column in row)) {
        return {
          code: "PGRST204",
          message: `Could not find the '${column}' column of '${this.table}' in the schema cache`,
        }
      }

      if (this.filters.some(([name]) => name.includes(column))) {
        return {
          code: "42703",
          message: `column ${this.table}.${column} does not exist`,
        }
      }
    }

    return null
  }

  private get rows(): Row[] {
    this.db[this.table] ??= []
    return this.db[this.table]
  }

  select(columns?: string, options?: { count?: string; head?: boolean }) {
    // `tracks(count)` in a select list is PostgREST's per-row count of a
    // related table: one number per parent row, no child rows in the body. The
    // other embeds (`alias:table(name)`) are not modelled, as before.
    for (const match of (columns ?? "").matchAll(/(?:^|[\s,])(\w+)\(count\)/g)) {
      this.embeddedCounts.push(match[1])
    }

    // A select() after insert/update/delete asks PostgREST to return the
    // affected rows; it does not turn the statement into a read.
    if (this.op === "select") this.op = "select"
    this.wantsReturn = true
    if (options?.head) this.headOnly = true
    if (options?.count) this.wantsCount = true
    return this
  }

  insert(payload: Row | Row[]) {
    this.op = "insert"
    this.payload = payload
    this.wantsReturn = false
    return this
  }

  /** One row, on one conflict column: the only shape modelled. */
  upsert(payload: Row, options?: { onConflict?: string }) {
    this.op = "upsert"
    this.payload = payload
    this.conflictColumn = options?.onConflict ?? "id"
    this.wantsReturn = false
    return this
  }

  update(payload: Row) {
    this.op = "update"
    this.payload = payload
    this.wantsReturn = false
    return this
  }

  delete() {
    this.op = "delete"
    this.wantsReturn = false
    return this
  }

  eq(column: string, value: unknown) {
    this.filters.push([column, "eq", value])
    return this
  }

  neq(column: string, value: unknown) {
    this.filters.push([column, "neq", value])
    return this
  }

  in(column: string, values: unknown[]) {
    this.filters.push([column, "in", values])
    return this
  }

  is(column: string, value: unknown) {
    this.filters.push([column, "is", value])
    return this
  }

  lt(column: string, value: unknown) {
    this.filters.push([column, "lt", value])
    return this
  }

  gt(column: string, value: unknown) {
    this.filters.push([column, "gt", value])
    return this
  }

  /**
   * PostgREST spells negation as `.not(column, operator, value)`. Only the
   * `is` form is used here — `.not("payload", "is", null)` means "has a
   * payload" — so that is the only one implemented, and anything else throws
   * rather than silently matching everything.
   */
  or(expression: string) {
    this.filters.push([expression, "or", parseOr(expression)])
    return this
  }

  not(column: string, operator: string, value: unknown) {
    if (operator !== "is") {
      throw new Error(`supabase-fake: .not(…, "${operator}", …) is not implemented`)
    }

    this.filters.push([column, "not-is", value])
    return this
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderBy.push({ column, ascending: options?.ascending ?? true })
    return this
  }

  limit(count: number) {
    this.limitTo = count
    return this
  }

  maybeSingle() {
    this.maybe = true
    this.single_ = true
    return this
  }

  /**
   * Present because its absence made a test pass for the wrong reason: without
   * it, `.insert(…).select().single()` threw a TypeError, the caller's error
   * path swallowed it, and "the row was not written" looked like a refusal
   * rather than a crash. A fake that is merely incomplete reads as a green test.
   */
  single() {
    this.maybe = false
    this.single_ = true
    return this
  }

  range(from: number, to: number) {
    this.rangeFrom = from
    this.rangeTo = to
    return this
  }

  gte(column: string, value: unknown) {
    this.filters.push([column, "gte", value])
    return this
  }

  lte(column: string, value: unknown) {
    this.filters.push([column, "lte", value])
    return this
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  then<R1 = any, R2 = never>(
    resolve?: ((value: { data: unknown; error: unknown }) => R1 | PromiseLike<R1>) | null,
    reject?: ((reason: unknown) => R2 | PromiseLike<R2>) | null
  ): PromiseLike<R1 | R2> {
    return Promise.resolve(this.run()).then(resolve, reject)
  }

  private run(): { data: unknown; error: unknown; count?: number } {
    const forced = this.failures.get(this.table)
    if (forced) {
      this.failures.delete(this.table)
      this.record(0)
      return { data: null, error: { message: forced, code: "FORCED" } }
    }

    const missingColumn = this.missingColumnError()
    if (missingColumn) {
      this.record(0)
      return { data: null, error: missingColumn }
    }

    const tooLong = this.filters.find(
      ([, op, value]) => op === "in" && (value as unknown[]).length > MAX_IN_LIST
    )

    if (tooLong) {
      // What supabase-js hands back when the request never completes: an error
      // and no rows. The real message is `TypeError: fetch failed`.
      this.record(0)
      return {
        data: null,
        error: {
          message: `TypeError: fetch failed (in() with ${(tooLong[2] as unknown[]).length} values)`,
          code: "",
        },
      }
    }

    const selected = this.rows.filter((row) => matches(row, this.filters))

    if (this.op === "insert") {
      const incoming = Array.isArray(this.payload) ? this.payload : [this.payload as Row]
      const created = incoming.map((row, offset) => ({
        id: `generated-${this.rows.length + offset + 1}`,
        ...row,
      }))

      // Primary-key uniqueness, enforced rather than assumed. Postgres raises
      // 23505 here, and `claimBillingEvent` reads exactly that code to decide a
      // Stripe event is a repeat delivery. A fake that quietly appended a
      // second row would let the idempotency test pass against a service that
      // had none.
      const clash = created.find((row) =>
        this.rows.some((existing) => existing.id === row.id)
      )

      if (clash) {
        this.record(0)
        return {
          data: null,
          error: {
            code: "23505",
            message: `duplicate key value violates unique constraint on ${this.table}`,
          },
        }
      }

      this.rows.push(...created)
      this.record(created.length)
      return this.shape(created)
    }

    if (this.op === "upsert") {
      const incoming = this.payload as Row
      const existing = this.rows.find(
        (row) => row[this.conflictColumn] === incoming[this.conflictColumn]
      )
      const stored = existing ? Object.assign(existing, incoming) : { ...incoming }

      if (!existing) this.rows.push(stored)
      this.record(1)
      return this.shape([stored])
    }

    if (this.op === "update") {
      // `unique (playlist_id, position)` on tracks, checked the way Postgres
      // checks it: per row, at the moment of the update, against every other
      // row of the set. Without it a reorder that parks two tracks on the same
      // position passed here and failed against the database — which is how a
      // set left half-parked by one failed save could not be saved again.
      if (this.table === "tracks" && this.payload && "position" in this.payload) {
        const position = (this.payload as Row).position
        const clash = selected.some((row) =>
          this.rows.some(
            (other) =>
              other !== row &&
              other.playlist_id === row.playlist_id &&
              other.position === position
          )
        ) || (selected.length > 1 && new Set(selected.map((row) => row.playlist_id)).size < selected.length)

        if (clash) {
          this.record(0)
          return {
            data: null,
            error: {
              code: "23505",
              message: 'duplicate key value violates unique constraint "tracks_playlist_id_position_key"',
            },
          }
        }
      }

      for (const row of selected) Object.assign(row, this.payload)
      this.record(selected.length)
      return this.shape(selected)
    }

    if (this.op === "delete") {
      this.db[this.table] = this.rows.filter((row) => !matches(row, this.filters))
      this.record(selected.length)
      return this.shape(selected)
    }

    let result = [...selected]

    if (this.orderBy.length > 0) {
      result.sort((a, b) => {
        for (const { column, ascending } of this.orderBy) {
          const left = a[column] as number | string
          const right = b[column] as number | string
          if (left === right) continue
          return (left < right ? -1 : 1) * (ascending ? 1 : -1)
        }
        return 0
      })
    }

    if (this.embeddedCounts.length > 0) {
      // The foreign key is the parent's singular name plus `_id` —
      // playlists → tracks.playlist_id — which is the only shape `services/`
      // embeds a count over.
      const foreignKey = `${this.table.replace(/s$/, "")}_id`
      result = result.map((row) => {
        const withCounts: Row = { ...row }
        for (const child of this.embeddedCounts) {
          const count = (this.db[child] ?? []).filter(
            (candidate) => candidate[foreignKey] === row.id
          ).length
          withCounts[child] = [{ count }]
        }
        return withCounts
      })
    }

    // The true size, before any ceiling. PostgREST answers `count: exact` from
    // the query, not from the page it hands back, so a capped response can
    // carry a count larger than its own body — which is precisely how a
    // truncated list and a correct total end up contradicting each other on the
    // same screen.
    const total = result.length

    if (this.limitTo !== null) result = result.slice(0, this.limitTo)
    if (this.rangeFrom !== null && this.rangeTo !== null) {
      result = result.slice(this.rangeFrom, this.rangeTo + 1)
    } else if (this.limitTo === null && result.length > MAX_ROWS_PER_RESPONSE) {
      // The ceiling, and the reason this fake could not see the bug it exists
      // to catch.
      //
      // PostgREST refuses to return more than `max_rows` (1000 in
      // `supabase/config.toml`, and the hosted default). It does **not** error
      // and it does **not** flag it: you get the first page and nothing that
      // says there was a second. Until this line, the fake returned everything,
      // so `services/` code that forgot to paginate passed every test and
      // truncated in production.
      //
      // Applied only when the query asked for neither `range()` nor `limit()`,
      // which is exactly the shape that gets truncated for real.
      result = result.slice(0, MAX_ROWS_PER_RESPONSE)
    }

    // Two different numbers, and the difference is the point of a `head`
    // query: it matches rows and returns none of them. Counting the matches as
    // if they had crossed the wire would make "count without fetching" and
    // "fetch everything and count it" look identical to a test.
    this.record(result.length, this.headOnly ? 0 : result.length)

    if (this.headOnly) return { data: null, error: null, count: total }

    const shaped = this.shape(result)

    // `count` rides along with the rows when the caller asked for one, and it
    // is the total rather than the length of what came back.
    return this.wantsCount ? { ...shaped, count: total } : shaped
  }

  private shape(rows: Row[]) {
    if (this.single_) {
      if (rows.length === 0) {
        return this.maybe
          ? { data: null, error: null }
          : { data: null, error: { message: "No rows found", code: "PGRST116" } }
      }
      return { data: rows[0], error: null }
    }
    return { data: this.wantsReturn || this.op === "select" ? rows : null, error: null }
  }

  private record(rowsTouched: number, rowsReturned = rowsTouched) {
    this.log.push({
      table: this.table,
      op: this.op,
      filters: this.filters.map(([c, o, v]) => [c, o, v] as [string, string, unknown]),
      rowsTouched,
      rowsReturned,
    })
  }
}

export function createFakeSupabase(
  seed: Tables = {},
  options: { missingColumns?: Record<string, readonly string[]> } = {}
): FakeSupabase {
  const db: Tables = structuredClone(seed)
  const log: Statement[] = []
  const failures = new Map<string, string>()

  return {
    from: (table: string) =>
      new Builder(table, db, log, failures, options.missingColumns),
    rpc: async (_name, args) => {
      const failure = failures.get("rate_limit_buckets")

      if (failure) {
        failures.delete("rate_limit_buckets")
        return { data: null, error: { message: failure } }
      }

      const rows = (db.rate_limit_buckets ??= [])
      const bucket = rows.find(
        (row) => row.key === args.p_key && row.window_start === args.p_window_start
      )

      if (!bucket) {
        rows.push({
          key: args.p_key,
          window_start: args.p_window_start,
          count: 1,
        })
        return { data: 1, error: null }
      }

      // Under the limit it increments; at the limit the conditional does not
      // fire and no row comes back.
      if ((bucket.count as number) >= args.p_limit) {
        return { data: null, error: null }
      }

      bucket.count = (bucket.count as number) + 1
      return { data: bucket.count as number, error: null }
    },
    log,
    tables: db,
    failNext: (table, message) => failures.set(table, message),
  }
}

/** Rows the tenancy suite shares, so "the other DJ's set" means one thing. */
export const OWNER = "profile-owner"
export const STRANGER = "profile-stranger"

export function seedTwoOwners(): Tables {
  return {
    playlists: [
      {
        id: "playlist-owned",
        user_id: OWNER,
        name: "Warm-up",
        genre: "techno",
        context: "opening",
        custom_context: null,
        custom_genre: null,
      },
      {
        id: "playlist-foreign",
        user_id: STRANGER,
        name: "Someone else's night",
        genre: "techno",
        context: "main",
        custom_context: null,
        custom_genre: null,
      },
    ],
    // Two tracks in the owned playlist on purpose: `moveTrack` returns early
    // when the target index falls outside the list, so a single-track seed
    // would let it pass without ever reaching a write.
    tracks: [
      {
        id: "track-owned-1",
        playlist_id: "playlist-owned",
        position: 1,
        name: "Opener",
        artist: "X",
        bpm: 124,
        energy_score: 4,
      },
      {
        id: "track-owned-2",
        playlist_id: "playlist-owned",
        position: 2,
        name: "Second",
        artist: "X",
        bpm: 126,
        energy_score: 5,
      },
      {
        id: "track-foreign",
        playlist_id: "playlist-foreign",
        position: 1,
        name: "Theirs",
        artist: "Y",
        bpm: 130,
        energy_score: 7,
      },
    ],
  }
}
