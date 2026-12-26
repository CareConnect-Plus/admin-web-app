# 0010 · Finance module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Finance section contains, and how each of its screens behaves. The
scope (features 25 to 28) plans Financial overview and wallets, Payroll, FX
rates and Payment gateways. The Figma Finance section (`HlaydYbHqVVzmZTPkusjmm`,
node `4458:42453`) instead designs seven sub pages: Earnings settlement, Direct
debit, Invoices, Payouts, Pay bands, Deductions and Financial reports. No spec
settles which structure is right, the data each screen shows, or the rules
behind its actions (who can dispute, retry, cancel, create, edit). The finance
endpoints do not exist yet.

## Assumption built on

- The Figma Finance section is the structure. The tenant sidebar's Finance group
  lists the seven Figma sub pages, in Figma's order, under `/finance/*`
  (`/finance/settlements`, `/finance/direct-debit`, `/finance/invoices`,
  `/finance/payouts`, `/finance/pay-bands`, `/finance/deductions`,
  `/finance/reports`). `/finance` opens the first one. The existing `/payroll`,
  `/fx`, `/gateways` and `/plans` routes stay reachable by URL but leave the
  sidebar.
- Every `/finance/*` page needs `FINANCE.read` (the existing `/finance` route
  entry covers them). The create and edit pages (`/finance/invoices/new`,
  `/finance/deductions/new`, `/finance/deductions/edit`) need `FINANCE.write`.
  Write controls (dispute, retry, cancel, create, edit, archive) sit inside
  `<Can permission="FINANCE.write">`. Hidden, never disabled. Export CSV only
  reads what the page already shows, so anyone with `FINANCE.read` sees it.
- UI only. Every figure, row and option comes from a typed stub module in
  `features/finance/` with each value marked `// STUB:`. Actions open their
  Figma dialogs and confirm with a `notify` toast; nothing is persisted.
- Layout, spacing and copy follow the Figma frames; type sizes, control sizes
  and colours follow `docs/design.md`, as in specs 0007 and 0008.
- Money shows through `formatMoney` (NGN), dates through `lib/format.ts`.

## Code area

- `app/(admin)/finance/**`
- `features/finance/**`
- `features/shell/nav.ts` (the Finance group)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- Each of the seven sub pages renders its Figma list frame: page header, summary
  cards, status tabs, the table, its empty state and pagination.
- Each record type with a Figma detail frame (settlement, mandate, invoice,
  payout, pay band, deduction) opens a detail page in the states Figma draws.
- Create and edit flows (invoice, pay band, deduction) render their Figma forms
  with client side validation of the visible rules.
- The Figma modals (dispute settlement, cancel mandate, retry collection and so
  on) open from their triggers and close cleanly.
- Financial reports offers three reports (Revenue summary, Earnings payout,
  Collection performance), a reporting period and a patient filter. Each shows
  its summary cards, its chart or breakdown cards, and its ledger; a filter with
  no records shows the Figma empty state. The choices live in the URL.
- Scope features 25 to 28 are not covered by this. Reconcile them with this
  structure.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect finance module` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
