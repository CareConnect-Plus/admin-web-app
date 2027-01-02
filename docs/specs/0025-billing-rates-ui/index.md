# 0025 · Billing Rates UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How a plan's price is set and changed. Scope feature 16 (Subscription plan
configuration) puts the price on the plan form, with a warning about the next
billing cycle. The Figma section (`HlaydYbHqVVzmZTPkusjmm`, node `4604:120256`)
draws a separate Billings page instead, where each plan has a rate that changes
from a chosen date. The API snapshot agrees with the Figma. No spec settles the
rules below.

## Assumption built on

- The Figma model. A rate is a monthly fee, an annual fee, an overage per
  patient, an overage per carer and an effective date.
- `/billing` lists the rates and `/billing/[planId]` shows one plan. Both are on
  the platform portal only, which is where Super Admins sign in, and need
  `SUBSCRIPTION_BILLING.read`. Every write needs `SUBSCRIPTION_BILLING.write`. A
  custom platform role given those permissions would get in too, as on `/plans`.
- Data comes from the `/sys/billing-rates` endpoints (connected 2027-01-02). In
  mock mode the `billingRates` group answers.
- The list endpoint gives one status at a time, so the page reads every Active
  and every Scheduled rate and shows one row for each plan: the rate in effect,
  else its first one, waiting. The dates and pages are worked out in the
  browser.
- Before a save the rate is read again. If someone else changed it, the admin is
  asked. If a change is already waiting, only Reload is offered. Cancelling only
  removes the change the admin was asked about.
- Prices are money, so any 5xx counts as a lost answer and nothing is sent
  again. A rate that already matches the form counts as saved.
- Archived plans can be given a rate too, because organisations stay on them.
- Configure sets a plan's first rate, and Update changes it later. The Figma
  draws Configure in orange on the empty page and grey on the filled one, so it
  is greyed out, with a reason, once every plan has a rate.
- A date after today waits as a scheduled change. Today applies at once. A past
  date is refused.
- One change can wait at a time, so Cancel Scheduled Rate takes the place of
  Update Rate. The contract says the same (`ALREADY_SCHEDULED`).
- Cancelling removes the waiting version from the history.
- Every box is required and 0 is allowed. The contract lets the overages and the
  date be empty.
- Affected tenants counts the tenants on plans with a change waiting.
- A plan with no current rate is not drawn. It shows a small empty state.
- Taken as slips in the Figma: the Tenants breadcrumb, the envelope on the date
  box, "Overage per Care", and dates that contradict each other between frames.
- Sizes and spacing follow the Figma. Colours, badges, date format and the
  confirm dialog follow `docs/design.md`. "Updated by" shows initials, because
  the contract has no photo.

## Code area

- `app/(admin)/billing/`, `features/billing/**`,
  `mocks/handlers/billingRates.ts`, `mocks/fixtures/billingRates.ts`
- `components/ui/popover.tsx`, `components/ui/tooltip.tsx` and the layering
  table in `docs/design.md`: both now open above a dialog. Before this, a date
  picker inside a dialog opened behind it.

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `SUBSCRIPTION_BILLING.read` can open Billings and
  a plan's rate. Nobody on the tenant portal can.
- AC-2: The page shows configured plans, scheduled changes and affected tenants,
  then each plan's rate, ten to a page.
- AC-3: Effective Date Range keeps only the rates that start within it, both
  ends included, and can be cleared.
- AC-4: Configure Billing Rate offers only plans without a rate, and explains
  any missing or wrong value.
- AC-5: A plan's page shows its current rate, the waiting change and every
  version, newest first, each with a status.
- AC-6: Update Rate opens with the current figures. A later date schedules the
  change, and today's date replaces the rate.
- AC-7: Cancel Scheduled Rate asks first, then leaves the current rate as it is.
- AC-8: Without `SUBSCRIPTION_BILLING.write`, no configure, update or cancel
  control shows.
- AC-9: With no rates, the Figma empty state shows and the figures read 0.
- Telling tenants about a change is not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect subscription plan configuration` to deliberate and ratify it. Until
then it stays flagged as an owed decision; it does not block marking the feature
`done`.
