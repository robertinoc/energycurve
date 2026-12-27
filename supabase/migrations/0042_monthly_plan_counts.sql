-- One row per month: how many accounts paid for each plan, and how many had it
-- as a gift, when the month ended.
--
-- `profiles.plan` only holds today's plan, so the backstage year table could
-- not say how many accounts paid in a month that was already over: 2026 lost
-- that, and the only copy was a CSV somebody had to remember to download.
--
-- `/api/cron/monthly-counts` writes the row of the month in progress every day
-- (Vercel's delivery is best effort: if the last day fails, the day before
-- stands) and stops touching it when the next month starts. `taken_at` says
-- which day the numbers are from.
--
-- Counts only: no account, no address, no id. Like `smart_order_runs`, it holds
-- no personal data and stays out of the data export and account deletion.
--
-- Apply by hand in the SQL Editor, dev first, then production. Re-runnable.
-- The app works before it is applied: past months read «no data», as today.

create table if not exists public.monthly_plan_counts (
  -- First day of the UTC month.
  month date primary key check (extract(day from month) = 1),
  taken_at timestamptz not null default timezone('utc', now()),
  paying_pro integer not null check (paying_pro >= 0),
  paying_pro_plus integer not null check (paying_pro_plus >= 0),
  courtesy integer not null check (courtesy >= 0)
);

-- Server only, like every table here.
alter table public.monthly_plan_counts enable row level security;
