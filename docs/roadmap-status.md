# Roadmap Status

## Section 1 — Product & Strategy

**Status:** Complete for v1 definition

What is now closed:

- ICP documented
- MVP scope frozen
- product KPIs defined
- track energy score range defined as `1–10`
- energy score v1 logic documented
- analysis rules documented
- context modes documented
- standard track duration documented

Repository anchors:

- [docs/product-strategy.md](/Users/robertinoc/Documents/code/energycurve/docs/product-strategy.md)
- [lib/product/strategy.ts](/Users/robertinoc/Documents/code/energycurve/lib/product/strategy.ts)

What is intentionally still future work:

- implementing the actual scoring engine
- implementing automated recommendation generation
- building the playlist ingestion and analysis workflows

## Section 2 — Setup & Infra

**Status:** Complete for foundation

What is now closed:

- GitHub repository
- Next.js + TypeScript + Tailwind + `shadcn/ui`
- WorkOS auth infrastructure chosen and wired
- Supabase used as database only
- initial schema created and aligned to the v1 product domain
- environment variables documented
- Vercel deployment configured
- basic structured logging centralized

Repository anchors:

- [docs/setup-infra.md](/Users/robertinoc/Documents/code/energycurve/docs/setup-infra.md)
- [docs/architecture.md](/Users/robertinoc/Documents/code/energycurve/docs/architecture.md)
- [docs/decisions.md](/Users/robertinoc/Documents/code/energycurve/docs/decisions.md)
- [lib/observability/logger.ts](/Users/robertinoc/Documents/code/energycurve/lib/observability/logger.ts)

Known non-blockers:

- WorkOS production unlock remains a deployment-hardening step, not a local foundation blocker
- dedicated Supabase production separation is still strongly recommended before production launch

## Section 3 — Auth & Users

**Status:** Complete for MVP

What is now closed:

- email/password signup
- email/password login
- logout
- route protection through `proxy.ts`
- secure WorkOS-backed session persistence
- minimal user model in `profiles`
- initial post-login dashboard
- auth failure handling and setup-state fallback
- optional Google sign-in as a secondary path
- initial auth workflow test coverage

Repository anchors:

- [docs/auth-users.md](/Users/robertinoc/Documents/code/energycurve/docs/auth-users.md)
- [docs/auth-hardening-backlog.md](/Users/robertinoc/Documents/code/energycurve/docs/auth-hardening-backlog.md)
- [app/login/page.tsx](/Users/robertinoc/Documents/code/energycurve/app/login/page.tsx)
- [app/signup/page.tsx](/Users/robertinoc/Documents/code/energycurve/app/signup/page.tsx)
- [app/dashboard/page.tsx](/Users/robertinoc/Documents/code/energycurve/app/dashboard/page.tsx)
- [proxy.ts](/Users/robertinoc/Documents/code/energycurve/proxy.ts)
- [lib/auth/password-auth.ts](/Users/robertinoc/Documents/code/energycurve/lib/auth/password-auth.ts)
- [services/profile-service.ts](/Users/robertinoc/Documents/code/energycurve/services/profile-service.ts)
- [tests/auth-routing.test.ts](/Users/robertinoc/Documents/code/energycurve/tests/auth-routing.test.ts)
- [tests/password-auth-helpers.test.ts](/Users/robertinoc/Documents/code/energycurve/tests/password-auth-helpers.test.ts)

Known post-MVP follow-ups:

- real email verification
- password reset / recovery
- broader auth integration / end-to-end coverage
- account settings / profile management

## Section 4 — Playlist Input

**Status:** Complete for MVP

What is now closed:

- playlist creation with required genre and context
- playlist listing and detail screens in the dashboard
- manual track entry with add/edit/remove and stable ordering
- paste-import with "Artist - Track" / "Track - Artist" parsers, live preview, numbering-prefix stripping, and BPM suffix extraction
- input validation and normalization (Zod, EN/ES messages)
- ownership-scoped persistence in Supabase
- error handling across parser, actions, and services

Repository anchors:

- [lib/playlists/parse-tracklist.ts](/Users/robertinoc/Documents/code/energycurve/lib/playlists/parse-tracklist.ts)
- [lib/playlists/schemas.ts](/Users/robertinoc/Documents/code/energycurve/lib/playlists/schemas.ts)
- [services/playlist-service.ts](/Users/robertinoc/Documents/code/energycurve/services/playlist-service.ts)
- [app/dashboard/playlists/actions.ts](/Users/robertinoc/Documents/code/energycurve/app/dashboard/playlists/actions.ts)

## Section 5 — Track Engine & Analysis Engine

**Status:** Complete for MVP (v1 rules)

What is now closed:

- energy score from BPM via band interpolation, with position fallback and manual override precedence
- energy curve generation from resolved scores
- detection: abrupt drops, abrupt spikes, flat zones, early peaks, weak endings, context violations
- set score per `SET_SCORE_RULES_V1` with penalty-by-category breakdown
- per-context scoring and best-fit context
- estimated set duration

Repository anchors:

- [lib/engine/energy-score.ts](/Users/robertinoc/Documents/code/energycurve/lib/engine/energy-score.ts)
- [lib/engine/analysis.ts](/Users/robertinoc/Documents/code/energycurve/lib/engine/analysis.ts)
- [docs/product-feature-02-set-analysis.md](/Users/robertinoc/Documents/code/energycurve/docs/product-feature-02-set-analysis.md)

## Section 6 — Recommendations & Results UI

**Status:** Complete for MVP (template-based)

What is now closed:

- localized (EN/ES) actionable recommendations per detected issue
- informational hints: no progression, too many rests
- reorder suggestion (ascending energy) shown only when it strictly improves the score
- results screen: set score + penalty arithmetic, interactive energy curve with issue markers, issue list, recommendations, original vs suggested order
- dashboard shows real playlists with Edit / Analyze shortcuts

What is intentionally still future work:

- persisting analysis results (KPI: playlists analyzed)
- AI-generated narrative recommendations
- PostHog product analytics
- production hardening follow-ups from `docs/auth-hardening-backlog.md`

Repository anchors:

- [lib/engine/recommendations.ts](/Users/robertinoc/Documents/code/energycurve/lib/engine/recommendations.ts)
- [lib/content/analysis-copy.ts](/Users/robertinoc/Documents/code/energycurve/lib/content/analysis-copy.ts)
- [app/dashboard/playlists/[id]/analysis/page.tsx](/Users/robertinoc/Documents/code/energycurve/app/dashboard/playlists/[id]/analysis/page.tsx)

## Section 7 — Analytics & Analysis History

**Status:** Complete for MVP (dashboards configured in PostHog, not in code)

What is now closed:

- `analyses` history table with content-hash dedupe (adoption KPI: playlists analyzed)
- PostHog server-side events: signup, playlist_created, analysis_started, analysis_completed
- Browser pageview/pageleave tracking (engagement KPI: time on results screen)
- Profile-id identity shared between server and browser events
- Graceful no-op everywhere when `NEXT_PUBLIC_POSTHOG_KEY` is unset

What is intentionally still future work:

- Building the actual PostHog dashboards (actives, analyses run, retention) — a PostHog-UI task, not code
- Alerting / weekly digests. One alert now runs in code (16 Dec 2026): a daily-capped
  mail to the backstage admins when smart ordering falls back for a reason
  retrying won't fix (`services/smart-order-alert-service.ts`,
  `docs/security/alerting.md`). Not yet seen arriving in a real environment
  (bench session `ALERTA`, pending row 45). The rest of the alert catalogue and
  the digests are still future work.

Repository anchors:

- [supabase/migrations/0003_analyses.sql](/Users/robertinoc/Documents/code/energycurve/supabase/migrations/0003_analyses.sql)
- [lib/analytics/posthog-server.ts](/Users/robertinoc/Documents/code/energycurve/lib/analytics/posthog-server.ts)
- [components/analytics/analytics-tracker.tsx](/Users/robertinoc/Documents/code/energycurve/components/analytics/analytics-tracker.tsx)
- [services/analysis-service.ts](/Users/robertinoc/Documents/code/energycurve/services/analysis-service.ts)

## Section 8 — Launch Readiness

**Status:** Code complete; deployment hardening tasks remain operational

What is now closed:

- password reset flow (`/forgot-password`, `/reset-password`) with Resend delivery and anti-enumeration
- email verification flow behind `AUTH_REQUIRE_EMAIL_VERIFICATION` (`/verify-email`, WorkOS-sent codes, resend)
- getting-started onboarding block on the empty dashboard
- `/api/health` uptime probe (overall status + database reachability, no sensitive detail)

What remains operational (not code):

- WorkOS `Production` unlock + Vercel production env vars
- dedicated Supabase production project + applied migrations
- PostHog project + `NEXT_PUBLIC_POSTHOG_KEY`
- Resend account + domain + `RESEND_API_KEY` / `RESEND_FROM_EMAIL`
- flipping `AUTH_REQUIRE_EMAIL_VERIFICATION=true` after one manual email test
- ~~external uptime monitor pointed at `/api/health`~~ built 26 Dec 2026 as `.github/workflows/uptime.yml` (every 15 min, mails the admins after two failures in a row); it needs three repository secrets to send the mail (pendientes, row 63)
- collecting user feedback post-launch

## Post-launch — DJ-familiar tracklist (feature 03)

**Status:** In progress (post-launch enhancement)

Making the playlist screen read like Rekordbox/Traktor so DJs feel at home. Full write-up: `docs/product-feature-03-dj-tracklist.md`; rationale in decision 25.

- PR1 — per-track metadata (key/genre/comment/duration) captured on import + persisted (migration `0008`) + `lib/music/camelot.ts`: **done**.
- PR2 — dense track table + live set curve + collapsible genre note + customizable columns, replacing the card-list editor: **done**.
- PR3 — reorder & save (drag + column sort → preview/Undo/Save + toast, persisted via bulk `reorderTracks`): **done**.
- PR4 — Export dropdown (For Rekordbox/Traktor/Serato-soon/CSV/TXT) + native metadata round-trip: **done**.
- PR5 — sidebar playlist tree: **done**.

## Post-launch — local audio files import (feature 04)

**Status:** Done

Third way in: pick audio files (or a folder) from disk; tags (BPM/key/genre/MIK energy/duration) are parsed client-side with music-metadata — audio never leaves the browser, only the parsed JSON (validated by `createAudioImportSchema`) reaches the server. Full write-up: `docs/product-feature-04-local-audio-import.md`.

Repository anchors:

- [lib/auth/password-reset.ts](/Users/robertinoc/Documents/code/energycurve/lib/auth/password-reset.ts)
- [lib/auth/email-verification.ts](/Users/robertinoc/Documents/code/energycurve/lib/auth/email-verification.ts)
- [lib/email/send-email.ts](/Users/robertinoc/Documents/code/energycurve/lib/email/send-email.ts)
- [app/api/health/route.ts](/Users/robertinoc/Documents/code/energycurve/app/api/health/route.ts)

## Strategy 2.0 — horizons (approved 2026-08-12)

Full strategy: `docs/product-strategy-v2.md` (market analysis, science-based
Energy Model v3, FREE/PRO/PRO+ plans at $9.99/$19.99).

- **H1 (now)**: in-browser audio analysis (meyda + web-audio-beat-detector — Essentia.js ruled out on AGPL, see spike-browser-audio-analysis.md) · Energy Model v3
  (arousal multi-feature, calibrated vs MIK tags) · set version history ·
  NML missing-files warning · M3U8-first for file-sourced playlists ·
  billing foundation (Stripe + plan gates).
- **H2 (next)**: Gig Mode (offline PWA) · global track library + insights ·
  set comparator · per-transition suggestions (B20 expansion) · USB export
  research.
- **H3 (later) is down to one item.** ~~Server-side batch analysis~~ declined
  20 Aug (`docs/research-server-side-batch.md`). ~~Title-lookup enrichment~~
  shipped 20 Aug (PR #166), given its own PRO+ capability 11 Sep. ~~Public set
  curves~~ shipped 14 Aug — `app/c/[token]` with stateless signed links
  (`lib/playlists/share-token.ts`), and listed as shipped further down this same
  file, which is how the staleness was spotted. **Only Beatport/Lexicon
  partnerships remain**, and that is an email and a months-long lead time rather
  than a build.

## Content, SEO & AEO — closed 12 Aug 2026, reopened 15 Sep 2026

> **The plan this work now follows is [`docs/seo/SEO-PLAN.md`](seo/SEO-PLAN.md)**
> (phases 0–5, task ids `SEO-E##`). Everything below this line is the August
> round and is closed; the plan is the live document.
>
> This pointer is here because its absence was the **only red item** in the
> production verification of 19 Sep: `AGENTS.md` named the plan and this file did
> not, so anyone opening the roadmap to find out where SEO stood read a section
> that declares itself closed and never mentions the plan that reopened it. It
> was a one-line fix and it was deliberately left undone, because the task that
> found it was to verify rather than to repair — see
> [`docs/seo/verificacion-produccion-2026-09.md`](seo/verificacion-produccion-2026-09.md).

Shipped in PRs #82 and #83:

- Landing copy rewritten around what the product actually does, with the
  vocabulary DJs really search ("energy flow", "energy arc", named set shapes).
  Removed the "upload a mix" promise, which was never true.
- StageLink LLC transparency: dedicated suite section, FAQ entry, footer line,
  transactional-email footer, and the operating entity named in both the terms
  and the privacy policy. Tests pin all of it in EN and ES.
- SEO: keyword-bearing metadata + `metadataBase`, `robots.ts`, `sitemap.ts`,
  a generated Open Graph image, and a schema.org graph (Organization with
  `parentOrganization: StageLink LLC`, SoftwareApplication with the price
  points, FAQPage generated from the rendered copy).
- AEO: 8-question FAQ in native `<details>` so answers ship in the HTML even
  collapsed. Baseline measured in `seo-aeo-baseline-2026-08.md` — 0 of 10
  target queries, domain not yet indexed. Re-measure ~Sep 2026.
  **Superseded**: the baseline's Spanish-first conclusion held until 22 Sep 2026,
  when `SEO-E14` shipped the five English translations. `/blog` in English was
  `noindex` for as long as it had nothing to list, and is not any more.
- `/pricing` published: FREE / PRO $9.99 / PRO+ $19.99, PRO marked recommended,
  roadmap capabilities rendered as "Soon" rather than check marks.

### Spanish got its own URLs — 17 Aug 2026

The August smoke-test round's most expensive finding: the Spanish site had no
address. Language was resolved on the client from `localStorage`, so the server
answered every request in English and a full Spanish translation of every
marketing page was unreachable to search engines and answer engines — the exact
space `seo-aeo-baseline-2026-08.md` named as the most winnable.

- **English stays at the root, Spanish lives under `/es`.** The existing English
  URLs are the ones already linked and measured; moving them to `/en` would have
  invalidated all of them for a cosmetic symmetry. `lib/content/locale-routing.ts`
  owns the arithmetic, pure and shared by server and client.
- **Six pages × two languages**, each with a **self-referencing canonical** plus
  the `hreflang` pair and `x-default`. Canonicalising `/es/pricing` to `/pricing`
  would have told Google the Spanish page was a duplicate not worth indexing,
  which is the failure this change exists to undo.
- Titles and descriptions are translated (`lib/content/page-metadata.ts`), the
  JSON-LD follows the route's locale, `og:locale` is `es_LA` (the copy is
  Rioplatense), and the sitemap lists all twelve URLs with their alternates.
- **Internal links are localized**, so a visitor on `/es` who clicks "Precios"
  stays in Spanish. The language toggle now navigates between the two URLs and
  also exists on `/pricing`, `/install` and the legal pages, which previously
  relied on the landing page having set the language first.
- The stored preference is written **only when the visitor uses the toggle**.
  `persistSiteLocale` also writes the app cookie the dashboard and transactional
  emails read, so persisting whatever language the URL happened to be would have
  silently switched a Spanish customer's receipts to English just by visiting the
  homepage. Landing on a URL is not a choice.
- All twelve routes still prerender as static: `<html lang>` is corrected on the
  client instead of read from the request, because reading the request in the root
  layout opts *every* page out of static rendering — a real per-request cost for
  an attribute Google ignores when determining page language.

The blog shipped 20 Aug 2026: the five Spanish seed articles are live, served
from this repo at `/blog` (EN index with an honest empty state) and `/es/blog`
(pipeline in `lib/blog/`, chrome copy in `lib/content/blog-copy.ts`, guarded by
`tests/blog.test.ts`). The footer's Resources column links to it — it briefly
shipped orphaned, fixed the same day.

Still open in this area: the Search Console property itself (code support
shipped via `GOOGLE_SITE_VERIFICATION`; claiming the domain needs the account).

## v3 — approved capability set (12 Aug 2026)

Seven capabilities, tiered in `product-strategy-v2.md`:

- **PRO**: slot-aware planning (curve mapped to wall-clock time) · planned vs
  played comparison · named target curve shapes · printable PDF set sheet.
- **PRO+**: save your own curve templates · residency mode (don't repeat recent
  sets at a venue) · collaborative B2B/B3B sets with other EnergyCurve users.

Native export (Rekordbox XML, Traktor NML, M3U8) is **free forever** — a
deliberate exception to the "engine depth is PRO" rule; see the strategy doc.

## Spike: browser audio analysis — done 12 Aug 2026

`docs/spike-browser-audio-analysis.md`. Verdict: **browser-first is viable, no
server needed**, with two corrections to the plan.

- **Shipped and selling (14 Aug 2026).** PRO: real BPM from audio, slot-aware
  planning, named curve shapes, printable set sheet, order history, planned vs
  played. PRO+: set comparator, global library, per-transition advice, custom
  curve shapes. Plus the first-run guide, shareable public curves, conversion
  and churn events, and a bilingual purchase email.
- **Gig Mode shipped 17 Aug 2026 — H2 is closed.** The booth view at
  `/dashboard/playlists/[id]/gig`: current track as the largest thing on screen,
  the next one with its tempo move already worked out, the arc with a marker where
  the DJ actually is, and one thumb-sized control. Position is bookmarked in
  `localStorage` per playlist so a locked phone or an evicted tab doesn't lose the
  place; a Screen Wake Lock keeps the screen on (opt-in — it costs battery, and
  the DJ knows whether the phone is plugged in); a narrowly scoped service worker
  (`public/sw.js`) makes the set openable with no signal. `gig_mode` flipped to
  `status: "shipped"` and the pricing card and matrix both dropped their "Soon".
- **Key detection, 17 Aug 2026: two of the four spike fixes are in, and the number
  is still unmeasured.** Per-window voting is on by default, and `keyAgreement`
  replaces a confidence score that used to read 0.4–0.85 while getting the mode
  wrong. Both Krumhansl and Temperley profiles ship with a picker in the harness;
  the default is unchanged so the next run stays comparable with the 21% baseline.
  HPSS and tuning correction are deliberately not done — the spike report explains
  why, and the order to work in. Still `status: "planned"`, still "Soon" on the
  pricing matrix, because no number justifies otherwise yet.
- **Key detection, 8 Dec 2026: the default is now `wide + temperley`, and the
  feature stays `planned`.** Measured on 7 Dec over 715 tracks of Robertino's
  Traktor collection (`docs/key-accuracy-2026-12-07.md`): it agrees with
  Traktor's key on 35 %, where `meyda + krumhansl` agreed on 27 % (paired sign
  test p ≈ 0.0004; p ≈ 0.001 on the 662 tracks outside the first run). Robertino
  adopted it on 8 Dec. It is set in one place, `DEFAULT_KEY_VARIANT` in
  `lib/audio/analysis-types.ts`, which both the product and
  `scripts/key-accuracy.mjs` read. Traktor is itself a detector, so 35 % is
  agreement, not accuracy. Still "Soon" on pricing. What is left:
  - an ear check of five disagreements (banco session TONO);
  - the major/minor error: 44 % of tracks get a different mode from Traktor,
    and the detector leans major. The report costs five ways to attack it.
    Option B, a margin before answering major, was built and measured on
    8 Dec (`docs/key-accuracy-mode-2026-12-08.md`) and is **off**: tuned on
    half the tracks, on the other half it matched "detected tonic, always
    minor" (48 % vs 50 %, p ≈ 0.70) and kept 4 of 71 major keys. The
    parameter (`majorMargin` in `DEFAULT_KEY_VARIANT`) stays at 0. Option C, a
    profile derived from this library, was measured on 16 Dec
    (`docs/key-accuracy-edm-profiles-2026-12-16.md`): it finds the tonic more
    often (62 % → 75 % out of sample) and does not tell the modes apart any
    better. **26 Dec 2026:** the recommendation is to close the major/minor
    task (`docs/key-mode-conclusion-2026-12-26.md`); Robertino decides (row 41).
- **Residency mode shipped 19 Aug 2026, and it reaches the reorder screen.** The
  playlist page warns about tracks played recently at the same venue; the analysis
  workbench additionally flags the ones the *current* order moves **earlier**, which
  is the only case that is new information. Computed against the live derived order
  rather than the engine's one-shot suggestion, because by then the DJ has applied,
  discarded and hand-moved things. It reports and does not intervene: excluding
  repeats from the optimiser would quietly weaken the curve with no explanation, and
  sometimes the repeated track is genuinely the one that fixes the set — the room is
  the DJ's call, the curve is ours.
- **Still open and worth naming**: Energy Model v3 is specified but unfitted and
  blocked on a labelled run over a tagged library — the same run key detection
  needs, so one session of tagged files unblocks both. Collaborative B2B/B3B sets
  shipped on 20 Aug 2026, in two steps. First: sharing a set read-only with another
  DJ who can leave suggestions. Then turn-based editing — the collaborator can
  reorder the set while holding the edit turn, which expires after twenty minutes
  idle so a closed laptop can't freeze the other person out. Deliberately **not**
  real-time co-editing: two DJs reordering one tracklist at the same instant needs
  conflict resolution, presence and a merge story, and none of that is what a B2B
  pair actually does the week before — they pass a draft back and forth, which is
  what a turn is. There are now no planned PRO+ capabilities left.

### What is not built yet

<!-- planned-capabilities:start -->
- `key_detection`
- `energy_model_v3`
<!-- planned-capabilities:end -->

Suggested CUE points were in this list from 01/11/2026 until later that same
day, when they came off the registry and `/pricing`: Phase A (PR #292)
recommended against building them on the current beat detection. They are
paused, not dropped — PRO when they ship, with fixing the beat phase as the
prerequisite. `docs/conversion-plan.md`, section 5.

Generated from `CAPABILITIES` in `lib/product/capabilities.ts` and checked by
`tests/doc-accuracy.test.ts`, which fails when this list and the registry
disagree. The prose in this file is prose and rots like prose — three claims in
`docs/billing.md` were still describing a pre-checkout product months after
checkout shipped, and residency mode was listed here as planned after it had
shipped. That is what the marked block is for: the one part of the roadmap that
cannot quietly go stale.
- **Essentia.js is out** — AGPL-3.0, unusable in a closed-source paid product.
- **Direct USB export researched and declined** — writing the database is
  solved, but a CDJ needs per-track ANLZ analysis files that only rekordbox
  produces. See `docs/research-usb-export.md` for the narrower playlist-injection
  idea that survived.
- **Energy Model v3 specified, not fitted** — every feature it needs already
  ships; the coefficients need a labelled run over a MIK-tagged library. Spec and
  fitting procedure in `docs/energy-model-v3.md`.
  Replaced by MIT parts: `web-audio-beat-detector` (tempo), `meyda` (spectral
  features), and our own spectral flux, spectral entropy, and Krumhansl-Schmuckler
  key detection. Meyda's own `spectralFlux` extractor is broken (throws under ESM),
  so that one is ours out of necessity.
- **Tempo: 8/8 exact** against the Mixed In Key tags on 8 real tracks. Production
  ready.
- **Key: 4/6 on a 6-track sample** — not shippable yet, and n is far too small to
  quote as a rate. Both misses were major/minor confusions, the tractable kind.
- **Speed: windowed sampling shipped 17 Aug 2026.** The framewise pass was 88% of
  a track's cost and exactly linear in frame count, so `lib/audio/sample-windows.ts`
  now reads three 30-second windows at the centre of equal divisions of the track
  instead of every frame — ~3× less work, with tracks under 90 s still analysed
  whole. Flux is segmented per window so no seam reads as an onset. Re-run the
  harness on a real library to quote the new wall-clock; the `Sampled` column
  reports what each row actually examined.

## Alpha feedback round 1 — Traktor fidelity, M3U8, key notation, energy tags (7 Sep 2026)

One alpha user's e-mail turned into four changes, one of which was a data-loss
bug in a live product. Full write-up, including the measurement that pinned it:
[docs/feedback-2026-09-alpha-traktor-keys-energy.md](feedback-2026-09-alpha-traktor-keys-energy.md).

- **Native exports now hand the DJ's library entries back verbatim.** The NML
  writer used to rebuild each collection entry from the eleven fields we model;
  a real Traktor 3.5.1 entry carries around twenty-five, so hotcues
  (`<CUE_V2>`), saved loops, the analysis fingerprint (`AUDIO_ID` +
  `INFO@FLAGS`), loudness, album/label, play counts and `LOCATION@VOLUMEID` were
  dropped on every export. Each source entry is now captured at import
  (`tracks.source_payload`) and re-emitted byte-for-byte; only the playlist
  node's order changes. Same for Rekordbox XML and its `<POSITION_MARK>` cues.
  Nothing is written into a DJ's library that did not come out of it — the
  synthesised "Energy N" comment is now opt-in per export.
- **Imports say what the file actually carried.** A per-field coverage summary
  on arrival, which distinguishes an absent value from a format that cannot
  express one (M3U8 carries a path and a duration, nothing else). Plus a more
  tolerant `#EXTINF` reader and filename-based matching so an M3U8 import can be
  enriched from the audio files afterwards.
- **One key column, in the notation the DJ reads** — Camelot, Open Key, musical
  or as-imported, switched from the column header and stored on the profile
  (`profiles.key_notation`). Key sorting moved to wheel position.
- **Energy is no longer assumed to be Mixed In Key's.** Read from a dedicated
  ENERGY frame, comment, grouping, lyrics, producer, composer or label, in every
  written form DJs actually use, with the source recorded per track. Documented
  publicly at `/energy-tags` — which was the user's actual question.

Migrations `0025_source_payload.sql` and `0026_profile_key_notation.sql` must be
applied before this deploys.

## Alpha feedback rounds 2–4 — harmony (11–16 Sep 2026)

The same user kept going, and the thread is now the reason the harmonic model
looks the way it does. Write-ups:
[round 2](feedback-2026-09-11-jordi-round-2.md),
[round 3](feedback-2026-09-15-jordi-harmony.md),
[round 4](feedback-2026-09-16-jordi-harmony-table.md).

- **Harmony reaches the order the DJ is actually looking at** (round 3, #224).
  The smart-order fallback sorted by energy and read no keys; it now runs the
  same optimizer as the analysis suggestions, capped at
  `REORDER_MAX_TRACKS = 80`.
- **His transition table replaced our wheel-distance heuristic** (round 4,
  decision 26). Ours called **half the Camelot wheel a clash** — 144 of 288
  recommended moves, `8A → 9B` among them. The table is a strict superset, so
  no previously-approved mix was taken away, and
  `lib/product/strategy.ts` stayed frozen: the eight columns map onto the four
  existing tiers. The optimizer does return different orders now.
- **Transitions speak his vocabulary** — "Energy Boost ++", "Mood change", and
  the parenthesised second choice — instead of one label for five different
  moves, and relative major/minor finally reads as a lift one way and a release
  the other.
- **The ±7% BPM crossfade margin is measured and reported per transition**,
  never folded into a score. Half- and double-time are matched, not flagged.
- **Still open on his side:** the NML re-import test he said he hadn't run yet.

## Backstage KPIs without ambiguity (26 Dec 2026)

**Status:** In a PR, not merged.

- "Never used" and "Used and left" are two cards; `dormant`, which added them,
  is gone. Active + used and left + never used + suspended = total users.
- "Ran an analysis" is its own card and names the total it is over (every
  account).
- Courtesy accounts (`COMP_PRO_PLUS_EMAILS`) are a category of their own in the
  cards, the plan bars, the filter, the CSV, the most active list, Opportunities,
  Free → Pro and AI usage: not paying, not PRO+, not Free. Reporting only; what
  each account can use did not change.
- Tests: `tests/backstage-courtesy.test.ts`.

## Activation emails — built dark (16 Dec 2026)

**Status:** Live in production since 17 Dec 2026: Robertino set
`ACTIVATION_EMAILS_ENABLED=true` in Vercel Production that day, after the
policy PR was merged. `CRON_SECRET`, `RESEND_API_KEY` and `RESEND_FROM_EMAIL`
exist in Production. The MAILS test-bench session (how the emails look in a
real client) is still to be run. **17 Dec 2026:**
Robertino approved the copy (no em dashes, no opening «¿») and the legal bases;
the privacy policy (dated December 2026) and RoPA T10 now name both emails, in
the PR from `claude/mails-activacion-politica`. Nothing is sent until that PR
is deployed and he flips the flag in Vercel, in that order
(`docs/pendientes-robertino.md`, row 43). Email verification stays optional by
his decision: the welcome goes to the address the account was created with.

Same PR: a new account through the OAuth callback (Google) now emits `signup`
with `method`. It emitted nothing before, so PostHog's signup count was
password-only. Showing signups by method in the backstage is a proposal
(`docs/proposals/metodo-de-registro.md`, row 54).

- Welcome email on signup, naming the next step (import the first set):
  `lib/email/activation-emails.ts`, sent by
  `services/activation-email-service.ts` from both auth doors
  (`persistWorkOSSession` and the OAuth callback), only for a profile created in
  the last 24 h, once.
- One reminder 3 days after signup (eligible until day 7) for accounts with no
  playlist: daily cron `/api/cron/activation-emails`, same `CRON_SECRET` as
  retention.
- At most once per person, without a migration: each send claims a
  `feature_usage` row through `consume_feature_quota` with limit 1 and a fixed
  period (`2000-01-01`), capability `lifecycle_email.*`.
- Tests: `tests/activation-emails.test.ts`,
  `tests/activation-email-service.test.ts` (Resend mocked at `fetch`; flag off
  sends nothing).

## Privacy & security close-out for five Asana tasks (17 Dec 2026)

**Status:** Repo side done; what remains is consoles and decisions
(`docs/pendientes-robertino.md`, rows 6, 8, 9, 51, 55).

- Account deletion (Art. 17): complete in code and configuration.
  `CRON_SECRET` is in Vercel Production and both cron routes answer 401
  without the bearer. The deletion log line no longer carries the deleted
  person's email (`services/backstage-service.ts`, test in
  `tests/backstage-admin-actions.test.ts`). How to verify without real
  accounts: `docs/compliance/borrado-de-cuenta-verificacion.md`.
- Security register: no critical or high finding open
  (`docs/security/remediation-register.md` §8). Production `npm audit` is 0.
- Transfers map completed per processor
  (`docs/compliance/international-transfers.md` §2). Sentry and GetSongBPM are
  **not active in production** (their keys are not in Vercel Production).
  Resend sends from São Paulo, per public DNS. ImprovMX (inbound mail for
  `@energycurve.app`) and the Gmail inbox behind `CONTACT_INBOX_EMAIL` receive
  people's messages and were not declared anywhere: added to the RoPA as
  unconfirmed.
- Migrations 0036–0038: present in dev (read-only check); 0038 applied in
  production by Robertino on 17 Dec.
- Sentry on the public subprocessor list (H-20): merged on 17 Dec (#360)
  without `SENTRY_DSN` in production, and reverted on 18 Dec. To re-apply
  only together with the DSN, the DPA and the region (pendientes row 8).

## Legal decisions of 17 Dec 2026 — published text

**Status:** Merged on 18 Dec 2026 (#361; merging was Robertino's approval).

- AI reordering moved from consent to performance of a contract in the
  privacy policy; the Anthropic line, in the policy and on `/subprocessors`,
  names everything the 16/12 audit found going out.
- First-touch paragraph published (approved wording, EN and ES).
- PostHog "Discard client IP data" switched on on 17 Dec 2026; it was off
  until then, so PostHog may have kept the connection IP before that date.
  The subprocessors line and the data export say so; recorded in the RoPA and
  `docs/compliance/privacy-by-design.md`.
- Tests: `tests/legal-decisions-2026-12-17.test.ts`.

## Product decisions of 17 Dec 2026

**Status:** Merged on 18 Dec 2026 (#362, 10:40 UTC).

- Home positioning and the Rekordbox / Mixed In Key FAQ answer no longer say
  EnergyCurve is "the only one"; they say it reads the set the DJ built
  (approved wording). Guarded by `tests/positioning-no-exclusivity.test.ts`.
- Withdrawing analytics consent while signed in now erases the first touch
  already stored on the profile (`DELETE /api/attribution/first-touch`,
  `eraseFirstTouch`). Tests: `tests/first-touch-withdrawal.test.ts`.

## Product decisions of 17 Dec 2026, second part

**Status:** Merged on 18 Dec 2026 (#364). Migrations 0039 and 0040 applied
in dev and production the same day, by Robertino.

- Consent record: a signed-in person's analytics answer is kept server side
  (account, date, answer, policy version; no IP or user agent), exported as
  `analyticsConsent` and deleted with the account. Policy and RoPA updated.
- Exports: a detected (estimated) key stays out of Rekordbox XML and Traktor
  NML; the CSV shows it with a "Key Estimated" column (and reads it back as an
  estimate); the set sheet marks it with an asterisk and a footnote.
- "Measure the audio" only fills a missing BPM; it never replaces one.
- Smart ordering deadline: 120 s → 45 s.
- Invalid AI answers: diagnosed in counts (log + `smart_order_runs`),
  repaired when the slip is small (≤ 2 tracks or 5 %), otherwise retried once
  inside the 45 s.

## Year 2026 snapshot in the backstage (26 Dec 2026)

**Status:** Merged on 26 Dec 2026. The page moved: see the next section.

- New tab `/backstage/year-2026` and its CSV: sign-ups, created something,
  analysed, came back, checkouts started, first payments, paying PRO and PRO+,
  courtesy, AI orderings and fallbacks, per UTC month of 2026.
- Every row says what it counts, its source, since when and its limit. A month
  before a source's first record reads "no data", never 0.
- Paying accounts by plan exist for today only (`profiles.plan` has no history),
  so December's have to be downloaded in December
  (`docs/pendientes-robertino.md`, row 61).
- Aggregates only: no email, name or id in the page, the CSV or the logs.
- `lib/backstage/year-snapshot.ts`, `services/year-snapshot-service.ts`; tests in
  `tests/backstage-year-snapshot.test.ts`.

## Backstage Year, one page per year (26 Dec 2026)

**Status:** In a PR, not merged. Migration 0042 not applied anywhere.

- `/backstage/year/<year>`, the current one by default; the old
  `/backstage/year-2026` redirects. Six cards with a bar per month, then the
  table. Sources and limits behind an icon per row, in full in `/report` and in
  the CSV.
- `monthly_plan_counts` (0042) keeps, per month, how many accounts pay for each
  plan and how many are gifted. Counts only. `/api/cron/monthly-counts` rewrites
  the current month's row every day at 23 UTC, because Vercel does not retry a
  missed run. Before the migration, a month that is over reads "no data".
- `tests/monthly-plan-counts.test.ts`, `tests/backstage-year-snapshot.test.ts`.

## Backstage Opportunities as a board (26 Dec 2026)

**Status:** In a PR, not merged. Stacked on the Year one.

- Cards by level with a big number, one line, the work already behind it and one
  action. No names or emails: the action opens the users table on that list.
- New: failing payments, checkouts opened in 90 days and never paid, sign-ups
  this month against the same days of last month, unknown origin.
- What shipped (#387, #393) sits under «Already acted on» and comes back if the
  accounts created since say it didn't work.
- `lib/backstage/opportunities.ts`, `lib/backstage/opportunity-work.ts`.

## Backstage Users: summary cards and a page per topic (26 Dec 2026)

**Status:** In a PR, not merged. Stacked on the Opportunities one.

- Four cards replace the closed «Details» rows, above the table. Each opens its
  page: `/backstage/revenue`, `/origin`, `/audience`, `/operations`. Every page
  checks for an admin itself.
- Same data and same panels as before; Users reads less (no activity feed).

## Suggested order scored against the set's own target (B22, 18 Dec 2026)

**Status:** Merged on 18 Dec 2026 (#366, 11:33 UTC). Decided by Robertino on
18 Dec (proposal B of #353).

- The deterministic suggested order now aims at, and is scored against, the
  declared shape or the saved template, the same target as the set's own
  score. Engine version 4 → 5.
- Changes `suggested_score` (shape or template sets) and `suggested_order`
  (template sets), stored in `analyses`. Not shown on a screen today.

## AI ordering aims at the DJ's curve (18 Dec 2026)

**Status:** Merged on 18 Dec 2026 (#368, 12:28 UTC). Decided by Robertino on
18 Dec (pendientes row 58; proposal items 3.1–3.5). Rule 4 of the prompt
(row 59, item 3.6): in a PR, not merged.

- The AI ordering route resolves the target with the same gated function as
  the analysis (`services/dj-target-service.ts`): template on PRO+, shape on
  PRO, otherwise genre and context. The model's `ideal_curve`, the fallback,
  the answer repair and the answer cache all use it.
- Rule 4 of the prompt, decided on 18 Dec: from "end on a strong, high-energy
  closer" to "end where the ideal curve ends (a strong, high-energy closer when
  it ends high)". The note beside the AI result says the same, EN and ES. Not
  tested with real calls before shipping; banco PROD20.1 checks it by hand.

## Documentation decisions of 17 Dec 2026

**Status:** Recorded; merged on 18 Dec 2026 (#363).

- R9, inactive accounts: option C. No account is expired, by decision; review
  in June 2027, when the option to evaluate is A with 24 months.
- H-23: the suggested order stays in the analysis page render. Review with more
  than 20 simultaneous users or in June 2027.
- PostHog retention: 1 year ("Default (1 year)", Free plan), read by Robertino
  in the console on 17 Dec. RoPA completed.
- Migrations 0032 and 0038 applied in production by Robertino on 17 Dec.
- `ACTIVATION_EMAILS_ENABLED=true` in Vercel Production since 17 Dec.
- PostHog organisation setting "Enable AI training on anonymized data" is on;
  recorded as optional for Robertino to switch off. No action taken.

## Reactivation emails: texts and a count, nothing sent (26 Dec 2026)

**Status:** In a PR, not merged.

- Two emails, EN and ES: one for accounts that never created anything, one for
  accounts that analysed a set and have not been seen for 30 days. Texts await
  Robertino's approval (`lib/email/reactivation-emails.ts`).
- `scripts/reactivation-emails.mjs --dry-run` prints counts per group, language
  and exclusion reason, never an address. There is no sending code, with or
  without `REACTIVATION_EMAILS_ENABLED` (off), and no cron.
- Before sending: legal basis, policy text and a working opt-out. See
  `docs/proposals/mail-reactivacion.md` and `docs/pendientes-robertino.md`,
  row 62.

## Roadmap 2027 kept in the repo (26 Dec 2026)

- The 2027 plan lives in `docs/roadmap-2027/`: the artifact's source, a README
  with the update steps, and a log. Asana holds each task's state.
- This file keeps recording what shipped; the 2027 plan is not copied here.
- `tests/roadmap-2027.test.ts` checks that every status names a real task.
