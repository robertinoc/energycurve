# EnergyCurve 2.0 — Product Strategy: The DJ Set Copilot

> Status: approved 2026-08-12. Supersedes the positioning sections of
> `product-strategy.md` (the engine constants and genre framework there remain
> canonical). Companion Asana import: `energycurve-roadmap-asana.csv`
> (delivered separately, not committed).

> **Status on 18 Dec 2026: read with these corrections.** The strategy (the
> loop, the free native export, the tier rule) still holds. These facts in it
> did not, and were checked against the code and the dated competitor reads:
>
> - **Prices.** The shipped prices are PRO US$9.99/mo · US$99/yr and PRO+
>   US$19.99/mo · US$199/yr (`PLAN_PRICING` in `lib/product/plans.ts`, since
>   the Stripe commit `fef5036` of 12 Aug 2026). The $5.99 / $11.99 in §6 never
>   shipped; `docs/roadmap-status.md` already quoted $9.99 / $19.99. §6 is
>   corrected below, revenue sketch included.
> - **Applicable fixes are uncapped on every tier**, not 3/month on FREE
>   (`applied_fixes` in `lib/product/capabilities.ts`, reason in
>   `docs/plan-gating.md`).
> - **Shipped since this was written** (all `shipped` in
>   `lib/product/capabilities.ts`): real audio analysis (PRO, tempo; key
>   detection is still `planned`), set version history, slot-aware planning,
>   named curve shapes, planned vs played, printable set sheet, multi-set split
>   (PRO); custom curve templates, residency mode, B2B/B3B sets, title lookup,
>   Gig Mode, global library, set comparator, per-transition suggestions
>   (PRO+). **Energy Model v3 is still `planned`.** The H1/H2 lists in §5 are
>   history, not a to-do list.
> - **"The only product".** Since #362 (merged 18 Dec 2026) the home page and
>   FAQ no longer say EnergyCurve is the only one; they say it reads the set the
>   DJ built. The "only product" sentence in §2 is the August reasoning, not
>   copy to reuse.
> - **Competitors (§2).** The current, quoted facts live in
>   `docs/seo/competitor-facts-2026-12-07.md` and feed the `/compare` pages
>   (SEO-E23). Since August: Mixed In Key is at version 12 and its price is not
>   citable (the shop prices by the visitor's country); DJ.Studio sells
>   US$99 / US$129 one-time licences and a US$29/mo subscription; SetFlow is
>   £2.99 / £4.99 a month, with an annual price and a £3.99 Weekend Pass; Lexicon
>   publishes US$10.49 / 20.99 / 249 / 499 but shows euros from Spain.

## 1. Vision

EnergyCurve stops being "a playlist analyzer" and becomes **the DJ set
copilot**: the tool a DJ opens between the library and the booth. The full
loop it owns:

**build → analyze → fix → export → play → learn from what was played.**

Today the product already covers build → analyze → fix → export better than
anyone (see §2). The strategy is to deepen that loop — real audio analysis, a
science-based energy model, performance tooling — not to pivot into library
management (Lexicon's turf) or playback (rekordbox's turf).

Tagline stays: **"Shape the curve. Own the dancefloor."**

## 2. Market analysis (August 2026)

| Product | Price | What it is | What it does NOT do |
|---|---|---|---|
| [Mixed In Key 11 / Flow](https://mixedinkey.com/) | **$58 one-time** | Desktop key + energy (1–10) + cue detection; writes tags | No set curve, no narrative analysis, no recommendations, no web |
| [Lexicon](https://www.lexicondj.com/pricing) | **US$10.49/mo** Essential · **US$20.99/mo** Ultimate · lifetime US$249/US$499 — read from their pricing page on 26 Sep 2026, after their own notice "Prices went up on September 8"; library conversion is free | Library manager: sync/convert between Rekordbox, Serato, Traktor, Engine, VirtualDJ, djay | Doesn't analyze the *set* — it organizes the *library* |
| [Mixo](https://thedjmixtape.com/mixo-vs-lexicon/) | Subscription-only; conversion paywalled | Library manager (Lexicon's weaker rival) | Same gap as Lexicon |
| [DJ.Studio](https://dj.studio/blog/dj-software-integration) | Paid desktop | AI-assisted mix *arrangement* (builds the actual mix audio) | Studio tool, not a set-planning copilot; validates "AI for sets" demand |
| [rekordbox](https://rekordbox.com/en/2026/04/rekordbox-for-android-now-supports-beatport-streaming/) | Free–Professional tiers | The player/ecosystem (CloudDirectPlay, Beatport Streaming on CDJs) | Analysis is per-track, not per-set; closed ecosystem |
| [OpenKeyScan](https://www.openkeyscan.com/best-key-detection-software-2026) | Free | Offline key detection, writes tags | Data provider only |

**The gap EnergyCurve owns:** nobody is the copilot of the set's *narrative*.
Mixed In Key produces per-track data; Lexicon organizes files; rekordbox plays
them. EnergyCurve is the only product whose unit of analysis is **the set as a
story** — energy curve vs an ideal, harmonic flow, actionable fixes, one-click
AI ordering, native export back to the booth. Strategy: deepen this moat.

Positioning line for marketing: *"Mixed In Key tells you what each track is.
EnergyCurve tells you what your SET is — and how to make it hit harder."*

## 3. Science-based Energy Model v3

### The research

Musical "energy" maps to the psychological construct of **arousal** (Russell's
circumplex model of affect). The MIR literature converges on a small set of
measurable predictors:

- **Spectral flux + spectral entropy alone explain ~65% of the variance in
  perceived arousal** ([Beyond Intensity: Spectral Features Effectively
  Predict Music-Induced Subjective Arousal](https://www.researchgate.net/publication/258443279_Beyond_Intensity_Spectral_Features_Effectively_Predict_Music-Induced_Subjective_Arousal)).
- Loudness (RMS), tempo, onset rate, danceability, spectral rolloff/skewness
  and beats-loudness band ratio round out the strongest feature set
  ([Audio features dedicated to the detection and tracking of arousal and
  valence](https://www.tandfonline.com/doi/full/10.1080/24751839.2018.1463749),
  [Modeling Perceived Emotion With Continuous Musical Features](https://www.researchgate.net/publication/200806322_Modeling_Perceived_Emotion_With_Continuous_Musical_Features)).

Today's engine derives energy from **tempo** (genre-anchored bands, B1/B14/B21)
refined by **tagged loudness** when present (B19). That is two of the six
strongest predictors — solid, but upgradeable.

### The v3 model

```
energy = f(tempo, RMS loudness, spectral flux, spectral entropy, onset rate)
```

- **Features**: computed in-browser by meyda + our own DSP (§4) — no audio ever leaves
  the DJ's machine.
- **Calibration**: regress against the Mixed In Key energies we already parse
  from comment tags. Our user corpus doubles as a free labeled dataset; MIK's
  1–10 scale is the industry's shared vocabulary, so agreeing with it where it
  exists (and extending beyond it where it doesn't) is exactly right.
- **Graceful degradation** (unchanged philosophy): full audio features → tag
  energy (MIK) → BPM-derived → position-estimated. Each source labeled in the
  UI, as today.

### Feasibility of "upload audio for analysis"

> **Superseded 12 Aug 2026 by the spike.** Essentia.js is **AGPL-3.0** and
> cannot ship in a closed-source paid product; its commercial licence is a
> negotiation with UPF with no published price. Replaced by an MIT stack
> (`web-audio-beat-detector` + `meyda` + our own flux/entropy/key). The
> browser-first conclusion below still holds and is now measured — tempo is
> 8/8 exact against Mixed In Key tags. Full findings and numbers:
> [spike-browser-audio-analysis.md](./spike-browser-audio-analysis.md).

The original reasoning, kept for the record: **[Essentia.js](https://mtg.github.io/essentia.js/)**
(Music Technology Group, UPF Barcelona; open source) runs the Essentia C++ MIR
library as WebAssembly **in the browser**, including BPM, key, all spectral
features above, and TensorFlow.js models
([TISMIR paper](https://transactions.ismir.net/articles/10.5334/tismir.111)).
The audio-files import already opens local files for tag reading; the same
`File` handles feed Essentia. Consequences:

- Privacy promise intact: "your audio never leaves your machine" becomes a
  *feature of the analysis*, not a limitation.
- Zero storage/compute infra cost. Server-side batch analysis stays in H3 as
  an optional upgrade if demand appears (large libraries, mobile).
- Fixes the #1 recurring user pain: wav/flac/aiff files without tags now get
  real BPM/key/energy instead of estimates or manual entry.

## 4. Integrations: what's possible, what's not

| Integration | Verdict | Why |
|---|---|---|
| **Spotify** | ❌ Dead end | `audio_features`/`audio_analysis` APIs [killed Nov 2024](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api), no replacement 18+ months later |
| **Title-lookup APIs** (SoundNet, Musicae, FreqBlog) | ✅ H3, PRO+ | Per-request cost; fills BPM/key/energy for tracks with no file and no tags ([landscape](https://dev.to/birrings/spotifys-audiofeatures-api-died-in-2024-heres-what-i-built-to-replace-it-3dn3)) |
| **Beatport** | 🤝 Long-term partnership | API is [partner-brokered, no public SDK](https://apis.io/providers/beatport/); worth pursuing once we have traction numbers |
| **Rekordbox / Traktor / Serato** | ✅ Already shipped (files) | Native import/export is our integration; USB-export research in H2 |
| **Lexicon** | 🤝 Complementary | They organize, we analyze; a "send to EnergyCurve" hook is a cheap partnership pitch |
| **Apple Music API** | ⚠️ Weak | Reduced fields; not DJ-relevant enough to prioritize |

## 5. Feature roadmap

### H1 — Now (1–2 months)
1. **Real audio analysis in the browser** (meyda + web-audio-beat-detector; *not* Essentia.js — AGPL): BPM + key + v3
   features for untagged files, opt-in per playlist, progress UI reusing the
   audio-import pattern. Validate key accuracy against MIK-tagged corpus
   before announcing accuracy claims.
2. **Energy Model v3** (arousal multi-feature + calibration, §3).
3. **Set version history**: original vs curated vs smart-ordered snapshots,
   A/B their curves/scores.
4. Pending polish: NML missing-files warning (#21), M3U8-first export for
   file-sourced playlists (#22).
5. **Billing foundation** (Stripe + plan gates) — needed before PRO launch.

### H2 — Next (3–4 months)
6. **Gig Mode**: performance view (big tracklist + curve + per-track notes),
   installable PWA, works offline.
7. **Global track library**: every track across playlists, dedup, "tracks you
   never play", per-track set appearances.
8. **Set comparator**: two sets side by side (curves, harmony, overlap).
9. **Per-transition suggestions**: expand the B20 harmonic engine into a
   track-to-track "what mixes well next" surface.
10. USB/export research (rekordbox device-library format).

### H3 — Later (5+ months)
11. ~~Server-side batch analysis~~ — **declined 20 Aug 2026**. Its own
    condition (*only if browser-first proves insufficient*) was tested and came
    back negative: 30 s per playlist locally, against an upload of ~2 GB for the
    same set. And it would make "your audio never leaves your computer" false,
    which is the one structural claim no web competitor can copy. Written up in
    [research-server-side-batch.md](research-server-side-batch.md) with the four
    signals that would reopen it.
12. ~~Title-lookup enrichment API~~ — **shipped 20 Aug 2026** (PR #166). PRO+ as
    specified here, confirmed 11 Sep when it got its own capability entry: the
    per-request cost is exactly why it belongs in that tier.
13. Beatport / Lexicon partnerships. **The only H3 item still open.**
14. ~~**Public set curves**~~ — **shipped 14 Aug 2026.** `app/c/[token]`, with
    stateless signed links rather than a share-token table: the id plus an HMAC
    of it, so nobody can walk the space of playlist ids and there is no row to
    create, expire or clean up.

## 6. Plans: FREE / PRO / PRO+

Design rule: **everything touching audio + the engine's depth is PRO;
everything with variable cost (AI, lookups) or pro-workflow is PRO+.**

One deliberate exception, decided 12 Aug 2026: **native export stays free
forever.** Getting the fixed order back into Rekordbox or Traktor is what makes
the analysis actionable at all — paywalling it breaks the loop the product is
built around, and it's exactly the move that makes Lexicon and MIXO resented
for charging per conversion. It also makes the free tier a genuine wedge rather
than a crippled demo. PRO earns its price on limits and on audio depth.
Claude smart ordering is THE PRO+ driver (real marginal cost → protected
margin). FREE must deliver the "aha": see your set's curve, feel the gap.

| Capability | FREE | PRO $9.99/mo · $99/yr | PRO+ $19.99/mo · $199/yr |
|---|---|---|---|
| Active playlists | 3 | Unlimited | Unlimited |
| Import (all formats incl. audio files) | ✅ | ✅ | ✅ |
| Analysis, score, curve, markers | ✅ | ✅ | ✅ |
| Applicable fixes | Unlimited (3/month in the August draft) | Unlimited | Unlimited |
| Export CSV/TXT | ✅ | ✅ | ✅ |
| Export native (Rekordbox/Traktor/M3U8) | ✅ | ✅ | ✅ |
| **Real audio analysis (browser)** | — | ✅ | ✅ |
| Energy Model v3 | — | ✅ | ✅ |
| Set version history | — | ✅ | ✅ |
| Custom genres/contexts | 2 | Unlimited | Unlimited |
| Search + organization | ✅ | ✅ | ✅ |
| **Claude smart ordering** | 1/month | 3/month | **Unlimited** |
| Gig Mode (H2) | — | — | ✅ |
| Global library + insights (H2) | — | — | ✅ |
| Per-transition suggestions (H2) | — | — | ✅ |
| Title-lookup enrichment (H3) | — | — | ✅ |
| Support / early access | Community | Standard | Priority + early access |

Heuristic (non-Claude) smart ordering remains available on every tier — the
fallback path never paywalls basic reordering.

### v3 capability set (approved 12 Aug 2026)

Six capabilities approved in one pass, after removing native export from the
paid tiers left PRO+ thin. Tier assignments follow the design rule above:
planning depth and engine work is PRO; variable cost, multi-user, or
whole-library workflow is PRO+.

| # | Capability | Tier | Why it earns its tier |
|---|---|---|---|
| 1 | **Slot-aware planning** — say "I'm on 01:00–03:00" and the curve maps to wall-clock time, flagging a peak that lands too early for the slot | PRO | *The* warm-up DJ's pain ("I burned the floor before the headliner"), and nobody in the market does it. Cheap to build on the curve we already draw. |
| 2 | **Planned vs played** — mark what you actually played, compare the planned curve against the real one | PRO | Closes the product loop (build → analyze → fix → export → play → **learn**) and is the strongest retention lever we have, because it brings the DJ back *after* the gig. Phaso does this from recordings; from a setlist it's cheaper and more actionable. |
| 3 | **Named target curve shapes** — warm-up, peak time, after-hours, sunrise, festival; optimize toward *that* shape instead of a generic ideal | PRO | Near table stakes: SetFlow and Mixgraph both ship five named shapes, and these are words DJs already use (see the vocabulary notes in `seo-aeo-baseline-2026-08.md`). |
| 4 | **Printable PDF set sheet** | PRO | Trivial to build, reads as unmistakably professional, and SetFlow already has it. |
| 5 | **Save your own curve templates** | PRO+ | The base shapes cover most DJs; saving personal templates is a power-user workflow. |
| 6 | **Residency mode** — "don't suggest anything I played at this venue in the last N gigs" | PRO+ | Needs the global library (already PRO+) plus played history, and it solves a real, specific pain for anyone holding a residency. |
| 7 | **Collaborative B2B / B3B sets** — invite other EnergyCurve users to build one set together, alternating tracks while keeping harmony and energy coherent | PRO+ | Deliberately PRO+: it is genuinely complex (multi-user invitations, shared playlist state, conflict handling) and nobody in the market does it. Multi-user by definition, so it belongs at the top of the ladder. |

**Sequencing note, not a pricing note:** PRO should not launch before in-browser
audio analysis works. Without it, PRO is only "the limits are removed", which is
hard to defend against SetFlow at £2.99–4.99/mo. With real audio analysis inside,
the story carries itself.

### Pricing rationale

- **$9.99 / $19.99** (shipped; the August draft said $5.99 / $11.99) sits just
  under Lexicon (US$10.49 / US$20.99 as of 26 Sep 2026 — they were $9.99 /
  $19.99 when this was written) while staying serious. Annual ≈ 2 months free.
- **No lifetime** at launch (protects recurring revenue; MIK's $58-once (unverified — their shop prices by the visitor's country, see `docs/seo/competitor-facts-2026-09-26.md`) and
  Lexicon's lifetime anchor exists — US$249 Essential / US$499 Ultimate as of 26 Sep 2026, up from $199/$399 — revisit at month 6 with churn data).
- Rough revenue sketch (paid users → MRR at 70/30 PRO/PRO+ mix):
  100 → ~$1.3k · 500 → ~$6.5k · 2,000 → ~$26k at the shipped prices
  ($12.99 average); the August draft's ~$780 / ~$3.9k / ~$15.6k used $5.99 / $11.99.

## 6b. Title lookup — shipped 20 Aug 2026

The H3 "lookup API for tracks with no file" item, built with **GetSongBPM**: free,
3,000 requests an hour, no card. The cost is a **mandatory visible backlink** to
getsongbpm.com — their terms suspend accounts without notice if it disappears. The
credit lives in the panel that uses the data, which is where it belongs anyway.

Two boundaries that are not negotiable, written down so a future change has to
argue with them rather than drift past them:

- **No audio is sent.** This feature exists *because* the DJ doesn't have the
  files; there is nothing to send even if we wanted to.
- **Artist and title are sent, and that is disclosed.** Opt-in per playlist, the
  recipient named in the panel copy above the button, and GetSongBPM listed in the
  privacy policy in both languages with an e2e test pinning it there.

Only tracks with no BPM are looked up. Re-asking about a track that has one would
spend the rate limit to overwrite better data with worse — a measured value, or the
DJ's own tag, beats a crowd-contributed one.

Paced at 250 ms and sequential rather than parallel: 3,000/hour is 1.2 per second,
and a burst of thirty is exactly the shape that trips a rate limiter.

## 7. Risks & open questions

- **Key accuracy** vs Mixed In Key: the spike measured 4/6 exact Camelot on a
  6-track sample — far too small to be a rate, and both misses were major/minor
  confusions. Validate on a corpus in the hundreds before any marketing claim;
  ship behind a "beta" label or hold key back and ship tempo first.
- **Claude cost per smart order**: per-playlist caching already implemented;
  monitor via ai-usage telemetry before raising FREE/PRO quotas.
- **Hobbyist churn**: DJs gig seasonally; annual pricing + Gig Mode are the
  retention levers.
- **Tag dependence until audio analysis covers everything**: v3 needs features
  OR tags; the degradation ladder keeps untagged libraries usable meanwhile.
- **Browser-first limits**: very large libraries (1k+ files) may strain
  in-tab analysis → batching UI, and H3's server path if real demand shows.
