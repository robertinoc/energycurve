-- One short-lived row per smart ordering the DJ cancelled, so the in-flight
-- request can learn the run was abandoned and NOT charge the monthly allowance
-- (nor record it in smart_order_runs as a real AI order).
--
-- Why a table and not the request's own abort: the DJ's Cancel aborts the fetch,
-- and lib/smart-order/run.ts stops the model and skips quota when that abort
-- reaches the route. On Vercel it does not reach the route reliably — the
-- function keeps running, the model finishes on its own, and afterResult charges
-- for an order nobody received (the 02/12 ESPERA.4 finding: cancelled runs still
-- spent the FREE and PRO allowance). Cancel is a separate authenticated POST,
-- which Vercel does deliver; it writes a marker here, and afterResult consumes
-- it (reads then deletes) right before charging.
--
-- Deliberately no profile_id or anything about the person, like
-- smart_order_runs: order_id is a server-generated random uuid, handed only to
-- the owning client over its authenticated stream, so a marker for it can only
-- be written by that client. The table holds no personal data, so it stays out
-- of the RoPA, the data export and account deletion. Rows are removed as soon as
-- the in-flight request reads them; created_at only exists so an abandoned
-- marker (its request was killed before it could consume it) can be swept.

create table if not exists public.smart_order_cancellations (
  -- The run's id, from the `start` event. Primary key: a second cancel for the
  -- same run is a no-op, not a duplicate.
  order_id uuid primary key,
  created_at timestamptz not null default timezone('utc', now())
);

-- For sweeping stale markers (a cancel whose in-flight request never consumed
-- it because the function was killed first).
create index if not exists smart_order_cancellations_created_at_idx
  on public.smart_order_cancellations (created_at);

-- Server only, like every table here: the service-role client writes and reads
-- it, and nobody else has a reason to.
alter table public.smart_order_cancellations enable row level security;
