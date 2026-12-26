-- «How did you find EnergyCurve?», asked once after an analysis, optional.
--
-- One choice from a fixed list and its date; no free text. `heard_from_shown_at`
-- is what makes it once per account and gives the denominator: how many saw it.
-- Null everywhere = never asked. No backfill. Kept apart from first_touch_*
-- (0034): that is what we measured, this is what the person says.
--
-- Columns of profiles, so deleting the account deletes them with the row.
--
-- Apply by hand in the SQL Editor, dev first, then production. Re-runnable.
-- The app works before it is applied: the question doesn't appear.

alter table public.profiles
  add column if not exists heard_from text,
  add column if not exists heard_from_shown_at timestamptz,
  add column if not exists heard_from_answered_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_heard_from_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_heard_from_check
      check (
        heard_from is null or heard_from in
          ('google', 'ai', 'instagram', 'youtube', 'friend', 'forum', 'stagelink', 'other')
      );
  end if;
end
$$;
