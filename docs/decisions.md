# Technical Decisions

## 1. WorkOS AuthKit over Supabase Auth

**Decision**

Use WorkOS AuthKit as the authentication system.

**Why**

- It matches the explicit product requirement.
- It provides a clean hosted auth experience with App Router support.
- It keeps authentication concerns separate from the application database.

**Consequence**

- Supabase is used only for app data.
- The app needs a profile sync layer to relate WorkOS users to database records.

## 2. Supabase Postgres for application data only

**Decision**

Use Supabase Postgres strictly as the data store for domain tables.

**Why**

- It preserves a clear auth/data boundary.
- It avoids coupling application records to Supabase Auth assumptions.
- It keeps future vendor changes more manageable.

**Consequence**

- Server-side data access is required for now.
- Client-side Supabase access is intentionally postponed.

## 3. Server-only Supabase service role client

**Decision**

Use `SUPABASE_SERVICE_ROLE_KEY` only in server modules.

**Why**

- It avoids secret leakage to the browser.
- It simplifies the initial infrastructure before RLS policies are designed around WorkOS identities.

**Consequence**

- All current reads and writes happen on the server.
- If browser-side access is added later, RLS policies and a browser-safe client strategy must be introduced first.

## 4. `proxy.ts` for route protection

**Decision**

Use `proxy.ts` instead of `middleware.ts`.

**Why**

- Next.js 16 renamed the file convention from `middleware.ts` to `proxy.ts`.
- The user requested middleware-based route protection, and this is the current framework equivalent.

**Consequence**

- Documentation calls out that `proxy.ts` satisfies the middleware requirement.
- Future upgrades should continue following the active Next.js convention.

## 5. Profile synchronization on auth success

**Decision**

Sync the application profile after successful WorkOS authentication and again when bootstrapping the dashboard.

**Why**

- It guarantees a `profiles` record exists early.
- The second sync makes the dashboard resilient if the callback-side sync ever fails temporarily.

**Consequence**

- There is a small amount of intentional duplication for reliability.
- Sync logic remains centralized in `services/profile-service.ts`.

## 6. Freeze product strategy before implementing the analysis engine

**Decision**

Document and freeze the EnergyCurve v1 product strategy in the repository before implementing the analysis engine itself.

**Why**

- The product scope is now clear enough to codify without prematurely building the full engine.
- Engineering needs a stable source of truth for score ranges, contexts, genres, and MVP boundaries.
- This keeps product intent from drifting between docs, schema, and future implementation work.

**Consequence**

- The repository now contains a canonical `docs/product-strategy.md` and `lib/product/strategy.ts`.
- The actual analysis engine remains future implementation work.
- Schema and domain types should align with the frozen strategy instead of placeholder assumptions.

## 7. Fail gracefully when WorkOS is not ready

**Decision**

Convert WorkOS initialization failures into guided setup states or safe redirects instead of raw framework error pages.

**Why**

- Early infrastructure environments frequently start without valid credentials.
- Recoverable failures are easier to debug than proxy/runtime crashes.
- This keeps the project runnable locally even before secrets are configured.

**Consequence**

- Auth entry points now distinguish between a healthy app and an incomplete auth setup.
- End-to-end authentication still cannot be verified without valid WorkOS credentials, but the app remains stable while being configured.

## 8. Keep the official AuthKit provider mounted

**Decision**

Mount `AuthKitProvider` even though the current app is mostly server-rendered.

**Why**

- The official WorkOS Next.js guide marks `AuthKitProvider` as required to cover auth edge cases.
- Hosted sign-in and callback flows can trigger browser-side router quirks during development without it.
- The small amount of extra client work is worth the stability gain for the authentication foundation.

**Consequence**

- Auth still remains mostly server-first in EnergyCurve.
- The app layouts include the provider so future WorkOS client hooks remain compatible.

**Amended (scope: app subtrees, not the root layout)**

The provider mounts in the `/dashboard` and `/backstage` layouts, not in the root
layout. On mount it calls the `getAuthAction` server action, which runs
`withAuth()` — and `withAuth()` throws on any route that did not pass through
`proxy.ts`. In the root layout that meant a 500 on a background POST for every
public page (`/`, `/privacy`, `/terms`, `/install`, the password-reset flow…).
The provider swallows the rejection client-side, so nothing looked broken.

Widening `config.matcher` to cover `/` was the alternative and was rejected: the
landing page is the highest-traffic route, AuthKit would add a session
decrypt-and-refresh to every hit (~14ms of measured `proxy.ts` time on a warm
local dev request, plus a WorkOS round-trip whenever the session needs
refreshing), and no client component consumes the auth context outside the app
subtrees. Public pages should reach the CDN with no per-request session work.

Guarded by `tests/auth-provider-scope.test.ts`, which fails if the provider is
mounted on a route `proxy.ts` does not match.

## 9. Use document navigation for hosted auth entry points

**Decision**

Use normal browser navigation for hosted auth entry points instead of `next/link`.

**Why**

- `/auth/login` and `/auth/signup` immediately redirect to hosted WorkOS URLs on another origin.
- App Router fetch navigation can surface `Failed to fetch` when a client transition follows an external redirect.
- A full document navigation is simpler and more reliable for provider handoffs.

**Consequence**

- Landing CTAs and auth-page CTAs that hand off to WorkOS perform regular browser navigation on purpose.
- `next/link` remains appropriate only when the destination stays inside EnergyCurve.

## 10. Separate infrastructure by environment

**Decision**

Use WorkOS `Staging` for local development, WorkOS `Production` for the Vercel production deployment, and prefer separate Supabase projects for dev and production.

**Why**

- WorkOS user IDs are environment-specific, even when the email address is the same.
- Sharing a single database across staging and production auth identities can create duplicate `profiles` rows for the same human user.
- Clean environment boundaries reduce the chance of testing against production state and make debugging much simpler.

**Consequence**

- `.env.local` should stay aligned with local URLs and WorkOS `Staging`.
- Vercel production env vars should use WorkOS `Production` credentials and production callback URLs.
- A separate production Supabase project is strongly recommended before product data starts to matter.

## 11. Start the product identity with an ISO mark

**Decision**

Introduce the EnergyCurve brand with a minimal waveform ISO mark before expanding into a larger visual system.

**Why**

- The product needed a recognizable identity without waiting for full product design.
- A single smooth waveform ties directly to the idea of rising and falling set energy.
- SVG logo assets are lightweight, scalable, and easy to reuse across the app, docs, and future marketing surfaces.

**Consequence**

- The current brand pass focuses on the logo, favicon, landing page, and auth surfaces first.
- Broader dashboard and product styling can build from the same palette and shape language later.

## 12. Use illustrative dashboard data during the design pass

**Decision**

Use intentionally static demo track and energy data for the branded dashboard interactions until product logic is implemented.

**Why**

- The goal of this pass is to validate product feel, layout, and interaction patterns.
- Real playlist analysis, BPM extraction, and scoring logic are still explicitly deferred.
- A clear illustrative layer keeps design momentum high without pretending the product logic already exists.

**Consequence**

- The dashboard graph, tracklist, and set metrics currently showcase interaction design rather than live playlist analysis.
- Infrastructure facts such as auth state, profile sync, and database-backed counts remain real underneath.

## 13. Prefer a centered product-poster layout for early brand expression

**Decision**

Push the landing page and dashboard toward a centered, launch-poster composition instead of a standard left-aligned SaaS marketing layout.

**Why**

- EnergyCurve needs to feel like a music-tech product, not just a generic operations tool.
- A centered composition gives the logo, tagline, curve visual, and product mockups more presence.
- This direction better matches the intended nightclub-meets-SaaS tone without overcomplicating the component system.

**Consequence**

- Hero sections, dashboard headers, and showcase cards now bias toward symmetry, glow-led framing, and stronger visual hierarchy.
- Future screens should preserve this visual grammar unless a product-specific workflow clearly demands a denser utility layout.

## 14. Return logout traffic to the landing page

**Decision**

After logout, redirect the user back to `/` instead of sending them to a login waypoint.

**Why**

- Returning to the landing page matches the product expectation more closely.
- It keeps the marketing surface and the auth entry surface cleanly separated.

**Consequence**

- Logout now returns to `/`.

## 15. Prefer app-controlled email/password entry over hosted handoff for the primary auth UX

**Decision**

Use app-controlled `/login` and `/signup` forms backed by WorkOS user-management APIs for the primary authentication experience.

**Why**

- The hosted handoff proved too opaque and unpredictable for a typical SaaS-style login and signup flow.
- Product-owned forms make sign-in and account creation debuggable, testable, and consistent for users who are not already known to the auth provider.
- WorkOS still handles credentials, token issuance, and session security underneath.

**Consequence**

- `/login` and `/signup` now submit directly to WorkOS-backed server actions that authenticate users and persist the session with `saveSession`.
- The hosted callback flow remains in the codebase for future auth methods, but it is no longer the primary entry point for email/password users.
- Sign-up currently marks accounts as verified immediately to keep the foundation phase unblocked; a stricter verification flow should be added before production hardening.

## 16. Add Google as a secondary WorkOS-backed auth path

**Decision**

Keep email/password under product-owned UI, but add a dedicated `Continue with Google` path that redirects into WorkOS social login.

**Why**

- EnergyCurve needs a faster sign-in option without giving up the predictability of app-controlled email/password forms.
- WorkOS already owns the OAuth callback, session creation, and identity handling, so social login can reuse the existing secure foundation.
- Keeping Google behind its own route makes the behavior explicit and easier to debug than mixing everything back into the hosted auth landing.

**Consequence**

- `/login` and `/signup` now include a Google CTA that routes through `/auth/social/google`.
- Google Social Login must be enabled in WorkOS for that button to work.
- Email/password and Google now coexist cleanly without reverting the whole auth experience to the hosted handoff.

## 17. Start landing copy with a locale-aware global navigation map

**Decision**

Introduce a small content dictionary for shared landing navigation labels before expanding the rest of the marketing copy.

**Why**

- The next copy pass will arrive in multiple parts and should not be hardcoded ad hoc inside the landing component.
- A minimal locale-aware structure gives EnergyCurve a clean base for English and Spanish copy without forcing full-blown i18n infrastructure too early.
- Shared navigation labels are the safest first slice because they touch multiple anchors and CTA surfaces.

**Consequence**

- Landing navigation labels now come from `lib/content/site-copy.ts`.
- The current marketing screen still renders in English by default, but the structure is ready for future locale switching.
- Future landing copy updates should extend the same content map rather than introducing scattered string constants.
- Hero, features, how-it-works, story, contact, CTA, and footer copy now all hang off the same content source instead of living inline in the page component.

## 18. Keep the public landing page client-light but interaction-capable

**Decision**

Use a small client-side landing shell for locale persistence, navbar scroll behavior, mobile navigation, and section reveal motion, while keeping the rest of the page component tree modular and content-driven.

**Why**

- The marketing page needs EN/ES switching, sticky navigation state, smooth section behavior, and lightweight motion from day one.
- These concerns are inherently client-side, but they do not justify turning the whole app into a heavily interactive frontend bundle.
- A dedicated landing shell keeps the interactivity contained and easy to evolve later.

**Consequence**

- The landing page now uses a focused client wrapper with modular section components.
- Language selection is persisted locally and updates the document language attribute.
- The rest of the app can stay server-first where that remains the better fit.

## 19. Use a public route handler for contact submissions

**Decision**

Implement the public contact form with `app/api/contact` instead of coupling it to auth or dashboard services.

**Why**

- The marketing landing is public and should not require WorkOS authentication.
- A route handler cleanly supports server-side validation, same-origin checks, honeypot handling, rate limiting, and structured logging in one place.
- This keeps the contact flow production-minded without introducing an unnecessary third-party form dependency.

**Consequence**

- Contact submissions are validated and sanitized on the server with Zod.
- The current implementation uses safe structured logging as the delivery fallback until a production notification channel is chosen.
- A future email or CRM integration can plug into `services/contact-service.ts` without changing the public form contract.

## 20. Close auth and users as an MVP-ready WorkOS layer

**Decision**

Treat section 3 of the roadmap as complete for MVP with WorkOS-backed auth, a minimal `profiles` record in Supabase, and explicit follow-ups for production hardening.

**Why**

- Signup, login, logout, session persistence, route protection, and profile synchronization are already implemented and working together.
- The project architecture intentionally separates WorkOS authentication from Supabase data storage.
- Waiting for every production-hardening concern would keep the roadmap artificially open even though the MVP auth layer is already usable.

**Consequence**

- Section 3 is now considered complete for MVP.
- Email verification hardening, password recovery, and automated auth integration tests remain explicit post-MVP follow-ups instead of hidden debt.

## 21. Use server actions for playlist and track mutations

**Decision**

Implement playlist ingestion mutations (playlist CRUD, track CRUD, tracklist import) as server actions in `app/dashboard/playlists/actions.ts` instead of API route handlers.

**Why**

- Route handlers exist in this repo only where they are required: auth redirect flows and the public, rate-limited contact endpoint.
- The dashboard already uses an inline server action (`logoutAction`), so this extends an existing pattern.
- Server actions avoid re-implementing the same-origin/CSRF boilerplate the public contact route needed, while keeping validation, ownership checks, and `revalidatePath` in one place.

**Consequence**

- All playlist mutations flow through `withAuth()` → profile sync → Zod validation → `services/playlist-service.ts`.
- Reads stay in server components that call services directly.
- If an external API consumer ever appears, dedicated route handlers can be added without changing the service layer.

## 22. Enforce data ownership in the service layer, keep RLS as default-deny

**Decision**

Treat `services/playlist-service.ts` as the security boundary: every function takes a `profileId` and scopes queries with `user_id` (or verifies playlist ownership before touching tracks). Do not add RLS policies at this stage.

**Why**

- All database access goes through the server-side service-role client, which bypasses RLS by design.
- RLS is enabled with zero policies, which is default-deny for the `anon` and `authenticated` roles — the anon key cannot read or write anything even if it leaks.
- Owner policies based on `auth.uid()` would be meaningless here because identities live in WorkOS, not Supabase Auth; no Supabase JWT ever reaches Postgres.

**Consequence**

- Ownership checks must never be skipped in new service functions — the database will not catch a missing check.
- If browser-side Supabase access is ever introduced, a real RLS strategy tied to WorkOS identities must land first (already tracked as technical debt).

## 23. Require genre and context at playlist creation

**Decision**

Make `genre` and `context` required fields in the playlist creation form and schema, even though the database columns are nullable.

**Why**

- The entire analysis engine (context engine, genre engine, scoring) needs both values to produce meaningful output.
- Asking at creation time costs the user two clicks; asking later requires an extra "not analyzable" state and nagging UI.
- The nullable columns are legacy from the initial schema and remain tolerated on read.

**Consequence**

- New playlists always carry a genre and a context.
- Read paths still tolerate `NULL` for rows created before this rule.

## 24. Analysis history with content-hash dedupe, PostHog for product analytics

**Decision**

Persist each analysis as an append-only row in `analyses` (deduped by an input hash over curve + genre + context), and instrument the four roadmap events (`signup`, `playlist_created`, `analysis_started`, `analysis_completed`) with PostHog — server-side via `posthog-node` keyed by profile id, plus a light browser tracker for pageviews/pageleave.

**Why**

- The adoption KPI is "playlists analyzed", so analysis events need to survive beyond the request; recomputation on page reload must not inflate the number.
- Server-side capture is reliable for funnel events (no ad-blockers, no client bundle cost); the browser SDK adds the engagement KPIs (time on results screen, retention) that only the client can measure.
- A single public `NEXT_PUBLIC_POSTHOG_KEY` feeds both SDKs, and everything no-ops gracefully when it is absent — analytics never breaks a product flow (same contract as logging).

**Consequence**

- Migration `0003_analyses.sql` adds the history table (default-deny RLS, service-role access only).
- `recordAnalysisSnapshot` runs fire-and-forget in `services/analysis-service.ts`; storage failures are logged, never surfaced.
- Server and browser share the profile id as the PostHog distinct id (`AnalyticsIdentify` on the dashboard ties the anonymous session to it).
- Dashboards for actives/analyses/retention are configured in PostHog itself, not in code.

## 25. DJ-familiar tracklist detail page (visual workbench)

The playlist **detail** page is a DJ-familiar workbench: a dense, Rekordbox-style track table plus a **live set energy curve**, and it is **visual only** — the full scored report (score, sub-scores, issues, recommendations, suggested reorder) stays on the separate **Analyze** page.

**Why**

- EnergyCurve's users live in Rekordbox/Traktor. A table + column layout they already recognize collapses the learning curve; the energy curve as the hero is our differentiator (Rekordbox's waveform is per-track, ours is per-set).
- Keeping score/issues off the detail view avoids two competing "verdicts" and keeps the workbench about *arranging* the set, not judging it.
- Per-track key/genre/comment/duration were already carried by DJ exports; persisting them (migration `0008`) lets the table show DJ-standard columns and lets native exports round-trip.
- Camelot is shown **without** harmonic coloring on purpose: sorting by key would line the colors up and imply a "harmonically optimal" set, which is false.

**Consequence**

- Migration `0008_track_metadata.sql` adds `tracks.musical_key/genre/comment/duration_seconds` (nullable). Parsers capture duration (Rekordbox `TotalTime` / Traktor `PLAYTIME`) + comment.
- The detail page renders `PlaylistWorkspace` (curve + genre note + `TrackTable`) instead of the old card list; the curve reuses `resolveTrackEnergies` + `buildTargetCurve` + `curve-geometry` (no new engine rules — honors the frozen-constants rule).
- Reordering is a preview-until-saved flow (drag + column sort) landing in a later PR; column preferences persist in `localStorage`.
- Full write-up: `docs/product-feature-03-dj-tracklist.md`.

## 26. A user's transition table replaces our Camelot distance heuristic

Harmonic compatibility is decided by the 24-row transition table in
`lib/music/harmonic-transitions.ts`, contributed by an alpha user, and not by
distance on the Camelot wheel.

**Why**

- The heuristic it replaces (±1 same ring smooth, ±2 boost, everything else a
  clash) marked **144 of the 288 recommended moves — half the wheel — as
  clashes**, including `8A → 9B` (A minor into G major, one accidental apart).
  Audit and numbers: `docs/feedback-2026-09-16-jordi-harmony-table.md`.
- The table is not a taste ranking: all 192 cells fall out of one rule, the
  pitch shift of the tonic, and the relation is symmetric. It was verified
  before adoption and the verification is now a test.
- It is a strict superset — **no move the old rules accepted is now rejected**
  — so adopting it cannot take away a mix the product had already blessed.

**Consequence**

- `HARMONY_RULES_V4.tierCosts` and every other constant in
  `lib/product/strategy.ts` are untouched: the eight columns map onto the four
  existing tiers. Which pairs sit in which tier changes, so the optimizer does
  return different orders — deliberately.
- `direction` is read from the table's column, which fixes the 24 relative
  major/minor moves that the wheel reported as directionless.
- `RatedTransition.level` carries the table's own name for the move ("Energy
  Boost ++", "Mood change"), shown in the transitions list in both locales.
- The ±7% BPM crossfade margin from the same file is **reported, never scored**
  (`tempoGap`, `HARMONIC_BPM_MARGIN`), which is why the constant lives beside
  the table and not in `strategy.ts`. Half- and double-time are matched rather
  than flagged.
- The 80-track reorder search is ~27% slower, because more candidate swaps now
  improve the objective. The lever if it ever matters is `REORDER_MAX_TRACKS`.

## 27. The Spanish `og:locale` stays `es_LA`, against the SEO plan

`og:locale` for Spanish pages is `es_LA`. `docs/seo/SEO-PLAN.md` (SEO-E10) asks
for `es_AR`; we are not doing that, and this entry exists so the question is
settled rather than re-opened by the next reader of the plan.

**Why**

- `og:locale` is not a free-form `language_TERRITORY` pair that any consumer
  parses by ISO rules. It is read against the consumer's own enumeration, and
  **Facebook's supported-locale list has exactly two Spanish entries: `es_ES`
  and `es_LA`.** `es_AR` is not one of them. Verified 19 Sep 2026 against the
  published list.
- So the plan's proposal would replace a value scrapers recognise with one they
  do not, on precisely the tags that exist to make a shared Spanish link preview
  correctly. It would be a regression dressed as a correction.
- The plan's underlying instinct is right and is already honoured: the copy is
  Rioplatense (voseo throughout), so labelling it `es_ES` would be wrong about
  the text we ship. `es_LA` is the closest admissible value to the truth.
- The ISO objection to `es_LA` is real and worth writing down: in ISO 3166-1
  alpha-2, `LA` is Laos. It does not decide this, because the tag is consumed
  against Facebook's table rather than ISO's — but it is the reason this looks
  wrong at a glance and keeps getting "fixed".

**Consequence**

- `OG_LOCALES` in `lib/seo.ts` is the single source; pages and blog articles
  both read it through `openGraphLocale()`. The plan's gap #10 (pages saying
  `es_LA` while articles said `es_AR`) cannot recur without one of them
  bypassing that function.
- Pinned by `tests/seo.test.ts` — the value itself, and that every marketing
  page in a language agrees on it.
- **Search targeting does not depend on this.** `hreflang` stays the bare `es`,
  so the page is offered to every Spanish speaker rather than one country. That
  separation is what makes a dialect hint safe to be specific about.

## 28. No `<meta name="keywords">`, in either language

The keyword set is gone rather than translated. `buildRootMetadata` no longer
emits a `keywords` field and `SEO_KEYWORDS` no longer exists.

**Why**

- Google's documentation lists it under unsupported tags: "The meta-keyword tag
  is not used by Google Search, and it has no effect on indexing and ranking at
  all." Verified 19 Sep 2026.
- SEO-E10 offered two options: add Spanish terms, or drop the property. The
  fourteen-item list was English and shipped on every `/es` page too, so the
  status quo was the one option that is not defensible — a bilingual site
  asserting its subject matter in one language only.
- Translating it means a second list to keep true forever, in exchange for
  something the authority states it ignores. Dropping it costs nothing
  measurable and removes the last piece of English metadata from Spanish pages.

**Consequence**

- The vocabulary the list encoded — DJs search "energy flow" and "energy arc"
  more than "energy curve" — is not lost. It belongs in the copy, where it is
  read, and it is recorded in `AGENTS.md` and
  `docs/seo-aeo-baseline-2026-08.md`.
- `tests/seo.test.ts` asserts the absence, because the way this comes back is
  somebody filling in a `keywords:` field that looks empty.

## 29. Spanish is Latin American with Rioplatense voseo, and that is now settled

All Spanish copy on the site — marketing pages, glossary, guides, articles,
transactional email — is written in Latin American Spanish using Rioplatense
voseo. Confirmed by Robertino on 19 Sep 2026.

**Why**

- **It is already shipped and indexed.** The five published articles and the
  forty-two glossary pages from #237 are written in that register. This is not a
  preference being expressed for the first time; it is a fact about live pages
  being written down before somebody changes it by halves.
- The question was genuinely open. The handoff recorded it as undecided because
  Jordi, the alpha DJ whose feedback drove the harmonic table, writes from
  Spain — a real argument for neutral Spanish. Robertino decided against it:
  the product is built in Argentina and the voice is the one it already has.
- **Not reversible cheaply.** Switching register means rewriting every indexed
  Spanish page, and a page rewritten after it ranks loses the thing it earned.
  Half-switching is worse than either: a site that says "vos" in the glossary
  and "tú" in an article reads as machine-translated, which is the single
  impression this copy most needs to avoid.

**Consequence**

- **Vocabulary, fixed.** These are the words, and the wrong column is wrong even
  where it is more common elsewhere:
  - **tonalidad**, not "key"
  - **temas**, not "canciones" and not "tracks"
  - **librería**, not "biblioteca"
  - **toque** / **tocar**, not "pinchar"
  - **placa**, not "tarjeta de sonido"
- Verb forms follow voseo: *creá*, *analizá*, *mirá*, *tenés*, *podés* — never
  *crea*, *analiza*, *mira*, *tienes*, *puedes*.
- This applies to new copy and to edits of old copy. A rewrite of an existing
  Spanish sentence keeps the register it is already in.
- `content/blog/README.md` already states the rule for articles; this entry
  widens it to the whole site and records who decided it and when.

## 30. The consent banner stays client-only, and the LCP stays where it is

SEO-E32 proposed a third way for the LCP on `/` and `/es`: move consent from
`localStorage` to a cookie so the server can read it, so the banner exists from
the first byte, so its size stops mattering. Evaluated on 25 Sep 2026 and
declined. `lib/privacy/consent.ts` and `components/privacy/consent-banner.tsx`
are unchanged.

**What was measured**

`npx lhci autorun`, mobile emulation, production build on `next start --port
3012`, three runs per route, medians. Two different numbers matter and they
disagree, so both are recorded:

| ruta | LCP reportado | FCP obs. | LCP obs. | elemento LCP |
| --- | --- | --- | --- | --- |
| `/` | 5189 ms | 147 ms | 208 ms | `p.mt-1` del banner |
| `/es` | 5482 ms | 98 ms | 155 ms | `p.mt-1` del banner |
| `/pricing` | 3678 ms | 97 ms | 97 ms | `header > p.mt-4` |
| `/es/blog/antes-de-tocar-no-despues` | 3686 ms | 104 ms | 104 ms | `article > p` |

The reported column is Lantern's projection: `throttlingMethod` is `simulate`,
onto 150 ms RTT / 1.6 Mbps with a 4× CPU slowdown. The observed columns are what
the run actually recorded. The premise of the task is true — the banner is the
LCP element on `/` and `/es` and on no other route — and the cost of it arriving
late is 61 ms and 57 ms observed.

**Why it was declined**

- **The budget is not in danger.** `lighthouserc.json` asserts
  `largest-contentful-paint` at `maxNumericValue: 7000`. `/` sits at 5189 ms and
  passes. Nothing is failing.
- **LCP is measuring the wrong element.** `/pricing` and the blog article prove
  that server-rendered text on this shell paints at FCP exactly. So the hero on
  `/` already paints at FCP too; it simply is not the *largest* block. The thing
  the metric is timing is a consent banner, which nobody is waiting for. Making
  it paint sooner moves the number and changes nothing about what a visitor
  waits for — which is the test this batch set.
- **The cookie reverses a deliberate stance.** `lib/privacy/consent.ts:19` says
  it outright: the choice is per browser, never needs to reach the server, and a
  consent cookie riding on every request is "the small irony this file exists to
  avoid". Paying that to move a passing metric is the wrong trade.
- **The banner's language is client-held too.** `consent-banner.tsx:41` resolves
  the locale from `readStoredSiteLocale` on any non-`/es` path. A cookie for
  consent alone would still leave `/` server-rendering the banner in English and
  swapping it to Spanish at hydration for anyone with a remembered preference —
  a flash of the wrong language on a consent notice, which is worse than the
  thing being fixed.

**What was corrected anyway**

The reason `consent-banner.tsx` gave for resolving locale on the client — "the
root layout is deliberately static — reading the request there would opt every
page out of prerendering" — is stale. Of 88 app routes in the current build,
`/_global-error` is the only one prerendered to static HTML, and `/`, `/es` and
`/pricing` are absent from `.next/prerender-manifest.json`. The comment now
states the reason that actually holds. The decision does not rest on it.

**Consequence**

- `tests/consent.test.ts:265` already locks this: on the server, consent reads
  as unset and nothing is rendered into the HTML. That test is the guard against
  this being undone by accident rather than on purpose.
- If the LCP on `/` is ever worth moving, the lever is the hero's own size and
  the shell's render path, not the banner.

## 31. Public pages are static, so nothing they share may read the request

26 Dec 2026. Entry 30 noticed that no route was prerendered and left it there.
The cause was one line: `app/not-found.tsx` and `app/(en)/not-found.tsx` read the
locale cookie, and Next compiles those files into every route below them. The
comment in the first one said it must never happen.

- The 404 renders in English and switches to the remembered language in the
  browser (`components/layout/visitor-not-found.tsx`). `/c/[token]`, which is
  dynamic anyway, keeps reading the cookie on the server.
- `/blog`, the articles, the sitemap and `llms.txt` revalidate hourly, because a
  future `publishedAt` is how an article gets scheduled.
- Entry 30's decision stands: the banner stays client-only. Its LCP table is
  history, since the banner is no longer the LCP element anywhere measured.
- Guards: `tests/static-marketing.test.ts`, `e2e/static-marketing.spec.ts`.

## Pending Technical Debt / Follow-ups

- Add automated auth/integration tests once the preferred testing stack is chosen.
- Add RLS policies aligned to WorkOS identities before browser-side Supabase access is introduced.
- Consider dynamic WorkOS redirect URI handling if Vercel preview environments need first-class support.
- Generate database types from Supabase automatically if the schema begins changing frequently.
