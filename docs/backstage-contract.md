# Backstage: common contract (EnergyCurve and StageLink)

Both admin panels share one structure and one set of definitions, each with its
own brand. This file is the contract. EnergyCurve applies it here; StageLink
applies it in its own repository. Change the contract first, then both panels.

The panel's language is **English**.

**It is a dashboard, not a report.** A big number, one line, colour by state, and
the detail one click away. No paragraphs on screen. It has to work on a phone.

## Navigation

A side menu, in this order: **Users, Opportunities, Analytics, Feedback, Year**.
Under it, a **Product** group with what only that product has (EnergyCurve: AI
usage and Audio spike). On a phone the menu is one row that scrolls sideways.

**Sub-items** hang from their section: always open in the side menu, and on a
phone only under the section you are in. Users has Revenue, Origin, Audience and
Operations. Year has one per year, the current one by default.

A section with nothing to show is left out, never shipped empty.
**EnergyCurve has no Feedback section today**: there is no feedback survey yet.
«How did you find us?» is not one: its answers are on Users, under the channels.

## Users screen, top to bottom

1. Title, with no subtitle
2. Health line: **nothing when all is well**, one line with links when something
   needs a person (see «Health line» below)
3. Eight KPI cards: name, number, one line of six words at most. The definition
   sits behind an info icon; how they add up, in a closed «How these are counted»
4. Four cards, each with its «More» to its own page:
   - Revenue: the monthly income big; how many pay, fail (amber) and stopped
   - Origin: the share of unknown origin, and a bar with the two main channels
   - Audience: how many countries, and a bar with the two main ones
   - Operations: the state of AI ordering in colour, open privacy requests, deletions
5. Table, 10 rows by default

The detail lives in the four pages, not on this screen. A bar always names its
parts with their counts, «Unknown» included.

Sources and limits sit in a closed «About this data» at the foot of each panel.
Outside those, no text runs past one line at 1440 px. The mono face is for
figures only.

> **StageLink has not applied this order yet.**

### Health line

- A single failing payment names the account and offers «View in Stripe» (only
  with a customer id) and «Write» (the «Payment issue» template; never sent by
  itself). Several say how many and link to Revenue.
- Every problem can be hidden, **that problem and not its kind**: a payment is
  the account plus the period that failed.
- Real risks (AI ordering, privacy requests, overdue deletions, unreadable
  billing) are only put off for 24 hours. The rest stays hidden until it changes.
- Hidden problems are kept in a backstage cookie, keyed by ids and never by
  email, and counted beside «How these are counted» with a «Show».
- **Hiding takes a notice off the line, never the data off its panel.**

## Opportunities screen

1. How many cards per level: act, look, know
2. The cards, most important first: level (high «Act» amber, medium «Look» cyan,
   info «Know» grey), a big number, one line, the work behind it, **one** action.
   Numbers with denominators and what to do sit behind «See more»
3. «Already acted on», closed: what has a fix shipped. It comes back to the board
   by itself when enough accounts created since say the fix didn't work

- **No name and no email on this screen.** «See them» opens the Users table on
  exactly those accounts (`?list=<id>`; the ids never travel in the URL).
- The work state is kept by hand (EnergyCurve: `lib/backstage/opportunity-work.ts`)
  and each entry names its source. A test fails when the source is gone or done.
- A rule that couldn't read its data says «Not checked», it is not left out.

> **StageLink has not applied this screen yet.**

## Year screen, top to bottom

1. Title, with «Report» and «Download CSV»
2. Six cards: Sign-ups, Created something, Analysed, Paid for the first time,
   Paying today, AI orderings. Each with its total and a bar per month. A month
   with no data is a dash, never a bar at zero
3. The table by month. Each row's source, start and limit sit behind its icon

All the text (definitions, limits, notes by month) is in the «Report» view and in
the CSV. A year that hasn't started says when it does, and reads nothing.

> **StageLink has no Year screen by year yet.**

## KPI cards

In this order: Total users, Active 30 days, Used and left, Never used, Reached value, New 30 days, Paying, Gifted

| Card | Definition |
|---|---|
| Total users | Every registered account |
| Active 30 days | Did something with the product at some point **and** came in during the last 30 days |
| Used and left | Did something, and has not come in for 30 days |
| Never used | Never did anything with the product |
| Reached value | Got to the step that shows what the product is worth. EnergyCurve: ran an analysis. StageLink: published page with content |
| New 30 days | Signed up in the last 30 days |
| Paying | A Stripe subscription in force today. Never a gift |
| Gifted | Paid access without paying |

Rules:

- Active + Used and left + Never used + suspended = Total users.
- Every card says what total it is out of.
- **No rate under 20 cases**: the counts are shown instead.
- Internal accounts are out of **every** number, and the panel says how many
  were excluded.

## Internal accounts

EnergyCurve's rule (`lib/backstage/internal-accounts.ts`). An account is internal
if its address is:

1. a backstage admin (`BACKSTAGE_ADMIN_EMAILS`);
2. a `+alias` of an admin;
3. on `@energycurve.app`;
4. on a reserved domain (`example.com/.org/.net`, `.test`, `.invalid`, `.localhost`);
5. listed in `BACKSTAGE_INTERNAL_EMAILS`.

Gifted access alone does **not** make an account internal.

> **Status in EnergyCurve: not applied.** The Users tab says how many accounts
> match and why; they are still counted. Applying it breaks the comparison with
> earlier snapshots, so it waits for Robertino's decision.

## Brand tokens

Each brand fills these; neither adds colours outside them.

| Token | EnergyCurve (`app/globals.css`) |
|---|---|
| Background | `--ec-bg` |
| Surface | `--ec-surface` |
| Border | `--ec-border` |
| Text | `--ec-text`, `--ec-text-muted`, `--ec-text-dim` |
| Accent | `--ec-violet` |
| Gradient | `--ec-gradient` |
| Fonts | Space Grotesk (headings), Manrope (body), Space Mono (figures) |

**State colours are the same in both panels:** active green `#4ADE80`, used and
left amber `#FBBF24`, never used grey `#9CA3AF`.
