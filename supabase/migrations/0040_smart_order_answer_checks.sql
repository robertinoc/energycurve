-- What was wrong with an AI answer, whether it was repaired, and whether it
-- was retried (decision of 17/12/2026, PR 2 point 7).
--
-- Production, 08/12 to 17/12: 3 of 13 orderings fell back with
-- `invalid_answer`, and nothing said which way the answer was wrong. These
-- columns say it, in counts only: no title, artist, track id or profile. The
-- table still has no link to a person.
--
--   attempts        attempts the route made: 1, or 2 when an unusable answer
--                   was retried. Null when the deadline or an error cut the
--                   attempt before it returned, and on every row from before
--                   this migration.
--   repaired        true when the AI's order had a small slip fixed
--                   (lib/smart-order/answer.ts). Null on older rows.
--   answer_problem  'unparsed' (not an order at all) or 'mismatch' (an order
--                   with tracks missing, unknown or repeated). Describes the
--                   first invalid answer; null when there was none.
--   ids_missing, ids_unknown, ids_duplicated
--                   the counts behind 'mismatch'; null for 'unparsed'.
--
-- Nullable, no backfill. The app works without this migration: the insert is
-- retried without these columns if PostgREST reports them missing
-- (services/smart-order-run-service.ts), exactly as it already does for 0036.

alter table public.smart_order_runs
  add column if not exists attempts smallint,
  add column if not exists repaired boolean,
  add column if not exists answer_problem text,
  add column if not exists ids_missing integer,
  add column if not exists ids_unknown integer,
  add column if not exists ids_duplicated integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'smart_order_runs_attempts_valid'
  ) then
    alter table public.smart_order_runs
      add constraint smart_order_runs_attempts_valid
      check (attempts is null or attempts in (1, 2));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'smart_order_runs_answer_problem_valid'
  ) then
    alter table public.smart_order_runs
      add constraint smart_order_runs_answer_problem_valid
      check (answer_problem is null or answer_problem in ('unparsed', 'mismatch'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'smart_order_runs_id_counts_nonnegative'
  ) then
    alter table public.smart_order_runs
      add constraint smart_order_runs_id_counts_nonnegative
      check (
        coalesce(ids_missing, 0) >= 0
        and coalesce(ids_unknown, 0) >= 0
        and coalesce(ids_duplicated, 0) >= 0
      );
  end if;
end
$$;
