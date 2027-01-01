# Data model

Source of truth: `supabase/migrations/`.

```mermaid
erDiagram
  ROLE ||--o{ OPPORTUNITY : "worked during"
  OPPORTUNITY ||--o{ STAGE_EVENT : "moves through"
  STAGE ||--o{ STAGE_EVENT : names
  JOURNAL_ENTRY }o--o{ OPPORTUNITY : mentions
  JOURNAL_ENTRY |o--o{ ACCOMPLISHMENT : yields
  OPPORTUNITY |o--o{ ACCOMPLISHMENT : proves
  ROLE ||--o{ ACCOMPLISHMENT : "earned in"
  ACCOMPLISHMENT }o--o{ PROMO_CRITERION : "backs up"
  ACCOMPLISHMENT |o--o{ KUDOS : "praised in"
  PERSON ||--o{ PERSON_PLACE : "worked at"
  ACCOMPLISHMENT }o--o{ PERSON : "done with"
  OPPORTUNITY }o--o{ PERSON : "worked on by"
  SHARE_LINK ||--o{ LINK_EVENT : "opened at"
```

`quota_period` and `uplift_rate` have no foreign key. A deal copies its uplift rate when it's won, so later rate changes never reach it. Won deals count toward a period by close date. `time_off`, `reminder`, `backup_run`, `profile` and `resume_original` stand alone.

## Customers are described, never named
`opportunity.name` holds a description of the customer, such as "Regional bank". There is no account table and no column for a company name. `customer_detail` adds an industry, a Fortune list (100 or 500) and a range of revenue for the portfolio's customer list. It is keyed by the description in lower case. The app and the Worker both refuse a description that reads like a legal company name (`looksNamed` in `src/deals/logic.ts`). That check is a reminder, not a guarantee.

## People
`person_place` holds each company where someone worked with you. It matches a role by company, not by key, so you can add a company you never had a role at. Renaming a company on Career moves its people. Journal entries are matched to people by name. `opportunity_person` links coworkers to deals. It has no role column: a person's job title comes from `person_place`.

## Past deals
`is_past` marks deals from before you tracked them step by step. A past win may have no `close_date`. A past loss must have one, and `lost_reason` and `learned` hold why it was lost. `app_state` sends past losses separately, as `lost`, without a contract value. Past wins count in yearly totals (`byYear` and `numbers` in `src/deals/logic.ts`). From `RATES_FROM` in `src/brand.ts`, past wins and losses also count in the win rate (`winRate`, and `won` and `closed` in `v_kpis`). `v_opportunity_funnel` leaves every past deal out, because it has no steps.

## Who can read what
| Login | Can do |
|---|---|
| `app`, used by the private app | Read and change the record, but never a journal entry's words or a shared page |
| `portfolio_reader`, used by the public site | Run `share.open_link` and `share.note_link`, and nothing else |
| `private_reader` | Read only, for your own SQL |

## Where each page reads from
| Page | Reads |
|---|---|
| Every private page | `private.app_state(date)`, which includes `private.v_completeness`. The math for Deals and the Dashboard is in `src/deals/logic.ts` |
| Your own SQL | `private.v_opportunity_funnel`, `private.v_kpis`, `private.v_quota` |
| A shared page | The saved copy in `private.share_link`, opened by `share.open_link(token hash)` |

A shared page is built in the browser by `src/portfolio/build.ts` from an explicit list of public fields, and saved as a frozen copy.
