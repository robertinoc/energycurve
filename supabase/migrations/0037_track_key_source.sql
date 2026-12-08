-- Where each track's key came from.
--
-- `tracks.musical_key` has been text with no provenance since 0008: a key from
-- the DJ's Rekordbox, one typed in the form and one our detector estimated all
-- looked the same. "Measure the audio" overwrote any of them with the
-- detector's answer, which agrees with Traktor on about 35 % of tracks.
--
-- The app now writes the source next to the key, and the measured-audio write
-- replaces a key only when it is empty or was itself detected. The condition
-- lives in the UPDATE, not in a read before it.
--
-- Nullable, and no backfill on purpose: rows written before this migration
-- keep a null source, and the app treats null as protected. Nobody knows where
-- those keys came from, so they are handled as the DJ's own.
--
-- The app works without this migration: every write that names the column
-- retries without it if PostgREST reports the column missing, and the
-- measured-audio write then only fills empty keys. Not personal data: it says
-- how a musical fact was obtained, nothing about who.

alter table public.tracks
  add column if not exists musical_key_source text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tracks_musical_key_source_valid'
  ) then
    alter table public.tracks
      add constraint tracks_musical_key_source_valid
      check (
        musical_key_source is null
        or (
          musical_key is not null
          and musical_key_source in ('import', 'file_tag', 'detected', 'lookup', 'manual')
        )
      );
  end if;
end
$$;
