# Verify: Tenant finance · spec 0010 · updated 2027-01-02

_Steps derived from the spec 0010 acceptance criteria and its value sourcing
table. `/check verify` runs these; `/test` locks the durable ones. "Mock server"
means `NEXT_PUBLIC_API_REAL` is empty. Sign in at `/sign-in` as
`anyone@careconnect.test` (Tenant Admin). Mock records reset when the page
reloads. With `all`, every action reaches real carers and patients, so use test
records only._

## UI / manual

_All pages_

- [ ] Open Finance in the sidebar → seven pages. Sign in at `/platform/sign-in`
      as `platform@careconnect.test` → no Finance pages → AC-1
- [ ] Change tab, page and dates on Earnings settlement, then search → the rows
      follow. Tab, page and dates are in the URL, the search text is not. Only
      Earnings settlement and Invoices have a date filter → AC-2
- [ ] Search for `zzz` → a no match state. Open `/finance/payouts/` with an
      unknown UUID → not found. Go offline and press Try again → what was on
      screen stays, with a notice → AC-3
- [ ] Sign in as `readonly@careconnect.test` → no create, edit, archive, run or
      record button anywhere, and `/finance/invoices/new` and
      `/finance/invoices/edit/…` are refused → AC-4
- [ ] On the live API, open a pending payout in two tabs, record it in one, then
      in the other → nothing is sent, and the page shows the newest state → AC-5
- [ ] Block the save request in DevTools, then save → one request, a message
      that it may have gone through, and the record loads again → AC-6

_Earnings settlement_

- [ ] Open the list → four figures, five tabs, and a CSV export that follows the
      filters. With no dates the cards say "This month so far", and the hold
      card says "Paused until resolved" → AC-7
- [ ] Open VIS-00164 → time, rate, deductions as names and amounts with no
      percent, history, and a Payout card that links PAY-2026-00127. Visit and
      patient are links, the carer is not. VIS-00168 says "Not in a payout yet"
      → AC-8
- [ ] Flag VIS-00168 without a reason → refused. With one → Disputed. VIS-00164
      has no flag button → AC-9
- [ ] Open VIS-00166 → who raised it, why, and the amount on hold. Nothing is
      chosen in advance. Reject with a note → it asks once more → AC-10
- [ ] Open VIS-00167 → "No pay band. The default rate was used." Recalculate is
      off until the preview for the chosen band has loaded, and off again after
      choosing another band. Save → still Pending → AC-11
- [ ] Open VIS-00165 → "The patient did not confirm the visit", and no retry →
      AC-12

_Payouts_

- [ ] Open the list → four figures, four tabs, schedule, masked bank account and
      amount on each card. The hold figure opens the disputed visits. "Export
      this page" downloads the payouts on screen → AC-13
- [ ] Press Run Payouts → yesterday is filled in, later days are off, and "Not
      in a payout yet" shows for all dates. Run → the payouts, their total, and
      one carer skipped with "No bank account yet" → AC-14
- [ ] Open PAY-2026-00127 → the visits it pays, and no method, transfer
      reference or bank edit button. Record Failed without a reason → refused.
      With one → Failed → AC-15
- [ ] Block the run request, run payouts, leave and come back → Run stays off
      until you tick that you checked the list → AC-16

_Direct debit_

- [ ] Register a mandate with a 9 digit account number → refused. With 10 digits
      → Pending, and only the masked number shows. Reopen the window → the
      number is gone. Activate asks you to confirm the bank approved it → AC-17
- [ ] Open DDM-00146 → the newest collection in the cards, and both collections
      below, each with its own actions → AC-18
- [ ] Record the pending one as Failed → a reason is needed. Convert the older
      failed one → the due date starts 7 days from today, the window says the
      invoice is sent right away, and the row links the invoice → AC-19
- [ ] Press Run Collection → the month, the mandates due with their dates, and
      the total. Confirm → the number opened and their total → AC-20
- [ ] Cancel a mandate → a reason is needed, and the window promises only that
      no further debits run → AC-21

_Invoices_

- [ ] Create an invoice for Uche Okonkwo → four service suggestions and no price
      filled in. Choose the family member → the sheet says "Given when saved",
      today's date, their name and email, and a total rounded to kobo. Save a
      draft, then send another → AC-22
- [ ] Edit INV-2026-00108 → patient, dates, lines and family member are filled
      in, and saving keeps it a draft. Delete it → it asks first, then returns
      to the list → AC-23

_Pay bands and deductions_

- [ ] Press Pay Band and compare with Figma `4458:46966` → name, hourly rate,
      and a checkbox for each active staff type in two columns. The start day is
      our own addition, which the Figma does not show → AC-24
- [ ] Save with no staff type ticked → "Choose at least one staff type". Tick
      two and save → the list and the record show both → AC-24
- [ ] Edit a pay band → its staff types are ticked. Change only the staff types
      → no start day shows, and the rate history stays. Change the rate → a
      start day shows, and a later day adds a Scheduled rate → AC-24
- [ ] Open Deductions, a record and the form → each says these are kept for the
      records. Enter more than 100% → refused. The preview follows a short pause
      after typing, and a failure shows only in the preview → AC-25
- [ ] In two tabs, edit the same pay band, deduction set and draft invoice → the
      second save asks first. A draft already sent offers only Reload → AC-26

_Financial reports_

- [ ] Open each report for this week, month and quarter → the page shows the
      report's own dates, and the chart has one pair of bars per month → AC-27
- [ ] Revenue → the invoice count is the sum of the rows. Earnings → "Total net
      earnings", and a Paid Out column. Collections → counts of attempts, one
      amount only, and the reasons ranked by count → AC-27
- [ ] Choose a patient and export → the CSV has the same report, dates and
      patient → AC-27
- [ ] On the live API, check that success rate and realization look like
      percents from 0 to 100 (we assumed this) → AC-27

## Commands

- [ ] `npx vitest run features/finance features/permissions lib mocks` → all
      pass
- [ ] `npx tsc --noEmit` → no errors
- [ ] `yarn build` → every `/finance` route builds
- [ ] `grep -rn "finance/stubs" app features components lib mocks` → nothing

## Acceptance-criteria coverage

| Criteria       | Automated test                                                |
| -------------- | ------------------------------------------------------------- |
| AC-1           | `features/permissions/routes.test.ts`                         |
| AC-2           | `settlements.test.tsx` (tab only)                             |
| AC-3 to AC-5   | `settlements.test.tsx`, `payouts.test.tsx`                    |
| AC-6, AC-16    | `payouts.test.tsx`, `invoices.test.tsx`, `lib/saving.test.ts` |
| AC-7, AC-8     | `settlements.test.tsx` (part), the rest by hand               |
| AC-9 to AC-12  | `settlements.test.tsx`                                        |
| AC-13          | by hand                                                       |
| AC-14, AC-15   | `payouts.test.tsx`, `rules.test.ts`                           |
| AC-17, AC-21   | by hand                                                       |
| AC-18 to AC-20 | `directDebit.test.tsx`                                        |
| AC-22, AC-23   | `invoices.test.tsx`, `rules.test.ts`                          |
| AC-24          | `PayBandDialog.test.tsx`, archive by hand                     |
| AC-25          | `deductions.test.tsx`                                         |
| AC-26          | `deductions.test.tsx`, `invoices.test.tsx`                    |
| AC-27          | `reports.test.tsx`, `rules.test.ts`                           |
