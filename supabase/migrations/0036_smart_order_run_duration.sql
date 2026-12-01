-- How long each smart ordering took, and how many tracks it ordered.
--
-- Since #311 an ordering may wait up to 120 s for the model before falling back
-- to the heuristic, and whether that budget is right is a product decision that
-- had no data behind it: the run record said who made the order, not how long
-- the DJ waited for it. These two columns are that data. The backstage panel
-- reads them to show the typical and the slowest wait, by set size.
--
-- Both nullable: rows written before this migration have neither, and the
-- route keeps writing a row (without them) if this migration hasn't run yet.
-- Still no personal data: a duration and a count say nothing about who.

alter table public.smart_order_runs
  add column if not exists duration_ms integer,
  add column if not exists track_count integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'smart_order_runs_duration_ms_nonnegative'
  ) then
    alter table public.smart_order_runs
      add constraint smart_order_runs_duration_ms_nonnegative
      check (duration_ms is null or duration_ms >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'smart_order_runs_track_count_positive'
  ) then
    alter table public.smart_order_runs
      add constraint smart_order_runs_track_count_positive
      check (track_count is null or track_count > 0);
  end if;
end
$$;
