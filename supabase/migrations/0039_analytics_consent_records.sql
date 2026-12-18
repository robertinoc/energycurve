-- Proof of the analytics consent answer, server side, minimal version
-- (decision of 17/12/2026, PR 2 point 3).
--
-- One row each time a signed-in person accepts or declines analytics: the
-- account, the date, the answer, and the version of the privacy policy they
-- answered under. Nothing else: no IP address, no user agent, no page. A
-- signed-out answer leaves no row; the browser keeps that one, as before.
--
-- Personal data (it is tied to an account), so: it goes out in the account's
-- data export, and it goes with the account, through the cascade below, when
-- the profile row is deleted. Kept while the account exists, because its job
-- is to show what the person chose (GDPR art. 7(1)).
--
-- The app works without this migration: the write logs and gives up if the
-- table is missing, and the export reads a missing table as "no records",
-- which is true before the table exists. Nothing here changes what the
-- banner does.

create table if not exists public.analytics_consent_records (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  decision text not null,
  policy_version text not null
);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'analytics_consent_records_decision_valid'
  ) then
    alter table public.analytics_consent_records
      add constraint analytics_consent_records_decision_valid
      check (decision in ('granted', 'denied'));
  end if;
end
$$;

create index if not exists analytics_consent_records_profile_idx
  on public.analytics_consent_records (profile_id, created_at);

-- Server-only, like every other table here: no policy, so neither anon nor
-- authenticated can read or write it through PostgREST.
alter table public.analytics_consent_records enable row level security;
