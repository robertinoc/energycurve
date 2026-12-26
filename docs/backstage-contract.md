# Backstage: common contract (EnergyCurve and StageLink)

Both admin panels share one structure and one set of definitions, each with its
own brand. This file is the contract. EnergyCurve applies it here; StageLink
applies it in its own repository. Change the contract first, then both panels.

The panel's language is **English**.

## Navigation

A side menu, in this order: **Users, Opportunities, Analytics, Feedback, Year**.
Under it, a **Product** group with what only that product has (EnergyCurve: AI
usage and Audio spike). On a phone the menu is one row that scrolls sideways.

A section with nothing to show is left out, never shipped empty.
**EnergyCurve has no Feedback section today**: there is no feedback survey yet.
«How did you find us?» is not one: its answers are on Users, under the channels.

## Users screen, top to bottom

1. Health notice
2. Eight KPI cards
3. Revenue
4. Table
5. Breakdowns: country, plan, status
6. Channels
7. Most active

Product and operations blocks (activity feed, privacy queue, deletions) go after
these.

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
