# 0010. Finance, the seven tenant finance pages on the live API

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Finance has seven pages: Earnings settlement, Direct debit, Invoices, Payouts,
Pay bands, Deductions and Financial reports. The screens exist but show made up
data. This spec connects them to the real API and adds the money steps the Figma
left out. The API never moves money. Finance sends it at the bank, then records
the result here, so the recording steps matter most.

## Requirements

**User stories**:

- As a finance officer, I want to run payouts and record each result, so that
  carers are paid once and can see it.
- As a finance officer, I want to register mandates, open collections and record
  how each one ended, so that no patient's bill is lost.
- As a finance officer, I want to hold, release or reject a visit's pay, so that
  a disputed amount is not paid by mistake.
- As an admin who may only view, I want to read these pages without controls I
  cannot use.

**Acceptance criteria** (the screens are built on stub data; none of these is
met on the live API yet):

_All pages_

- **AC-1**: A tenant admin with `FINANCE.read` sees the seven pages under
  Finance. Without it, or on the platform portal, nobody does.
- **AC-2**: Figures and lists come from the API, which filters and pages them.
  Tab, dates and page live in the URL. Search text does not. A page shows a date
  filter only where the API has one: Earnings settlement and Invoices.
- **AC-3**: Loading, empty, no match, failed and unknown record each have their
  own state. A failed refresh keeps what is on screen and says so. If the API
  refuses access, the data goes at once.
- **AC-4**: Every create, edit, archive and money action needs `FINANCE.write`,
  and is hidden without it.
- **AC-5**: Just before an action on one record is sent, the record is read
  again. If it can no longer take that action, nothing is sent and the page
  shows the newest record and who acted. If that read fails, nothing is sent.
- **AC-6**: When no answer comes back, nothing is ever sent again on its own.
  The admin is told it may have gone through, and the record or list reloads.

_Earnings settlement_

- **AC-7**: The list shows four figures, tabs All, Pending, Settled, Failed and
  Disputed, search and dates. Export gives the API's CSV with the same filters.
- **AC-8**: A visit shows its time, rate, pay, deductions and history, and a
  Payout card with the net amount, payout reference, payout status and settled
  time. The wallet balance before and after, and the wallet transaction number,
  are gone.
- **AC-9**: A pending visit that is not in a payout can be flagged for dispute
  with a required reason.
- **AC-10**: A disputed visit shows who raised it, why, and the amount on hold.
  It is resolved by choosing Release payment or Reject payment, with nothing
  chosen in advance, and a required note that the form says the carer will read.
  Reject asks once more.
- **AC-11**: A pending visit with no pay band, and not in a payout, shows a
  warning and a recalculate form with a pay band and a required note. The form
  says the chosen band also becomes the carer's pay band. Recalculate works only
  after the preview for that band has loaded. The visit stays Pending.
- **AC-12**: A failed visit shows why it does not qualify for pay, and offers no
  retry.

_Payouts_

- **AC-13**: The list shows four figures and tabs All, Pending, Processed and
  Failed. There is no Disputed tab. The on hold figure links to the disputed
  visits. The export button reads "Export this page" and exports those rows. The
  mandate list does the same, as the API exports neither.
- **AC-14**: Run payouts asks for an end date (yesterday at first, never later)
  and shows the amount not yet in a payout. Afterwards a result window lists the
  payouts created, their total, and the carers skipped with the reason.
- **AC-15**: A pending payout can be recorded as Processed or Failed in a window
  that shows the carer, amount and masked account. Failed needs a reason, and
  says the carer sees it and the visits return to the next run.
- **AC-16**: While a payout run or a collection run is being sent, that run
  cannot be started again. After a lost answer it stays blocked until the admin
  ticks that they checked the list. This holds after leaving the page or signing
  out, until the browser tab is reloaded or closed.

_Direct debit_

- **AC-17**: A mandate can be registered with patient, amount, weekly or
  monthly, bank, account name, a 10 digit account number and a first debit date.
  It starts as Pending. Activate asks the admin to confirm that the bank
  approved it.
- **AC-18**: The mandate page shows the newest collection in the Figma cards and
  lists every collection below. Each row offers the actions its own status
  allows, so an older failed or pending one can still be finished.
- **AC-19**: A pending collection can be recorded as Successful or Failed, with
  a reason for Failed. A failed one can be retried, or converted to an invoice
  with a due date that starts 7 days from today. The window says the invoice is
  sent to the patient right away.
- **AC-20**: Run collection lists the mandates the API says are due and their
  total. Afterwards the message gives the number opened and their total.
- **AC-21**: Cancelling a mandate needs a reason. The window promises only that
  no further debits run on it.

_Invoices_

- **AC-22**: An invoice can be saved as a draft or sent. A service is typed,
  with name suggestions and no price filled in. The recipient is the patient or
  one of their registered family members.
- **AC-23**: A draft can be edited, deleted (after a confirmation) or sent from
  its page. Editing only saves, it never sends. An invoice that is no longer a
  draft cannot be changed. If someone deleted the draft, the admin is told so
  and returns to the list.

_Pay bands and deductions_

- **AC-24**: A pay band can be added, edited and archived. A new rate has a
  start day, today at first and never in the past, and the form says it applies
  to visits that finish after it.
- **AC-25**: A deduction set can be added, edited and archived, with at most
  100% in total and a start day that is today at first and never newly set in
  the past. The list, record and form say that these are kept for the records
  and that carer pay still uses the platform fee and tax.
- **AC-26**: Editing a pay band, a deduction set or a draft invoice asks first
  when someone else changed the same values meanwhile.

_Financial reports_

- **AC-27**: Three reports cover this week, this month or this quarter so far,
  in Lagos days, with the real dates shown, and can be narrowed to one patient.
  Export gives the API's CSV for the same report, dates and patient.

## Decision

**Chosen option**: Option 2, keep the seven pages, connect them, and add the
steps the API needs to finish a payout or a collection.

The Figma stays the model for layout, and for the wording of windows it draws.
Where a screen shows a value the API does not have, or states something the API
does not do, the API wins.

**Implementation skills**: `tanstack-query` · `msw`

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns the data, so there is no migration. Types
come from `lib/api/openapi.json` through `features/finance/types.ts`.

| Entity        | Key                            | Relationships                                             | Wire types                                                  |
| ------------- | ------------------------------ | --------------------------------------------------------- | ----------------------------------------------------------- |
| Earning       | `visitId` (`visitRef` to read) | one per visit; one carer, one patient; at most one payout | `EarningRow`, `EarningDetail`, `Dispute`, `Calculation`     |
| Payout        | `id` (`reference` to read)     | one carer; many earnings                                  | `PayoutRow`, `PayoutDetail`, `RunResult`, `Skipped`         |
| Mandate       | `id` (`reference` to read)     | one patient; many collections                             | `MandateRow`, `MandateDetail`, `Eligible`, `CollectionRun`  |
| Collection    | `id`, inside the mandate       | at most one invoice                                       | `Collection`                                                |
| Invoice       | `id` (`reference` to read)     | one patient; many lines                                   | `InvoiceRow`, `InvoiceDetail`, `InvoiceItem`, `ServiceLine` |
| Pay band      | `id`                           | many staff types, many carers; many past rates            | `PayBand`, `PayBandDetail`, `StaffRate`                     |
| Deduction set | `id`                           | one staff type; ordered entries                           | `DeductionSet`, `DeductionDetail`, `Entry`                  |
| History entry | `id`                           | many per record; pay bands have none                      | `Activity`                                                  |

**State transitions** (the API decides them):

- Earning: Pending → Settled, or Disputed. Disputed → Pending (released) or
  Failed (rejected). The portal shows the status returned.
- Payout: Pending → Processed or Failed. Both are final. A failed payout returns
  its visits to the next run.
- Mandate: Pending → Active → Cancelled, or Pending → Cancelled (`ASSUMED:`).
- Collection: Pending → Successful or Failed. Failed → Pending (retry,
  `ASSUMED:`) or Moved to invoice.
- Invoice: Draft → Sent → Paid, or Overdue. Only a draft can change.
- Pay band: Active → Archived. Deduction set: Scheduled or Active → Archived.

**API surface**: all under `/api/v1/admin/tenant/finance`, with a bearer token.
Reads need `FINANCE.read`, everything else `FINANCE.write`.

| Endpoint                                           | Method           | Key inputs                                                           | Returns                                               | Key errors                             |
| -------------------------------------------------- | ---------------- | -------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------- |
| `/settlements`                                     | GET              | `status`, `search`, `from`, `to`, `page`, `size`                     | page of `EarningRow`                                  |                                        |
| `/settlements/summary`                             | GET              | `from`, `to`                                                         | `EarningsSummary`                                     |                                        |
| `/settlements/export`                              | GET              | `status`, `search`, `from`, `to`                                     | CSV, up to 10,000 rows                                |                                        |
| `/settlements/{visitId}`                           | GET              |                                                                      | `EarningDetail`                                       | 404                                    |
| `/settlements/{visitId}/preview`                   | GET              | `payBandId`                                                          | `Calculation`                                         |                                        |
| `/settlements/{visitId}/recalculate`               | POST             | `payBandId`, `note`                                                  | `EarningDetail`                                       |                                        |
| `/settlements/{visitId}/dispute`                   | POST             | `reason`                                                             | `EarningDetail`                                       | 409 `NOT_PENDING`, `ALREADY_IN_PAYOUT` |
| `/settlements/{visitId}/resolve`                   | POST             | `decision` (RELEASE, REJECT), `note`                                 | `EarningDetail`                                       |                                        |
| `/payouts`                                         | GET              | `status`, `search`, `page`, `size`                                   | page of `PayoutRow`                                   |                                        |
| `/payouts/summary`                                 | GET              |                                                                      | `PayoutSummary`                                       |                                        |
| `/payouts/{id}`                                    | GET              |                                                                      | `PayoutDetail`                                        | 404                                    |
| `/payouts/run`                                     | POST             | `periodEnd`                                                          | `RunResult`                                           |                                        |
| `/payouts/{id}/status`                             | POST             | `status` (PROCESSED, FAILED), `failureReason`                        | `PayoutDetail`                                        |                                        |
| `/mandates`                                        | GET, POST        | `status`, `search`, `page`, `size`; or `MandateInput`                | page of `MandateRow`; `MandateDetail`                 | 409 `MANDATE_EXISTS`                   |
| `/mandates/summary`, `/mandates/eligible`          | GET              |                                                                      | `MandateSummary`, `EligibleList`                      |                                        |
| `/mandates/{id}`                                   | GET              |                                                                      | `MandateDetail`                                       | 404                                    |
| `/mandates/{id}/activate`, `/mandates/{id}/cancel` | POST             | none; or `reason`                                                    | `MandateDetail`                                       |                                        |
| `/mandates/run`                                    | POST             | none                                                                 | `CollectionRun`                                       | 409 `NOTHING_DUE`                      |
| `/collections/{id}/result`                         | POST             | `status` (SUCCESSFUL, FAILED), `failureReason`                       | `MandateDetail`                                       |                                        |
| `/collections/{id}/retry`                          | POST             | none                                                                 | `MandateDetail`                                       |                                        |
| `/collections/{id}/invoice`                        | POST             | `dueDate` in the query                                               | `MandateDetail`                                       |                                        |
| `/invoices`                                        | GET, POST        | `status`, `search`, `from`, `to`, `page`, `size`; or `InvoiceInput`  | page of `InvoiceRow`; `InvoiceDetail`                 | 409 `NO_FAMILY_MEMBER`                 |
| `/invoices/summary`                                | GET              |                                                                      | `InvoiceSummary`                                      |                                        |
| `/invoices/{id}`                                   | GET, PUT, DELETE | `InvoiceInput` on PUT                                                | `InvoiceDetail`; 204 on DELETE                        | 404, 409 `NOT_A_DRAFT`                 |
| `/invoices/{id}/send`                              | POST             | none                                                                 | `InvoiceDetail`                                       |                                        |
| `/pay-bands`                                       | GET, POST        | `status`, `search`, `page`, `size`; or `PayBandInput`                | page of `PayBand`; `PayBandDetail`                    | 409 `NAME_IN_USE`                      |
| `/pay-bands/summary`                               | GET              |                                                                      | `PayBandSummary`                                      |                                        |
| `/pay-bands/{id}`                                  | GET, PUT         | `PayBandInput` on PUT                                                | `PayBandDetail`                                       | 404, 409 `NAME_IN_USE` (`ASSUMED:`)    |
| `/pay-bands/{id}/archive`                          | POST             | none                                                                 | `PayBandDetail`                                       |                                        |
| `/deductions`                                      | GET, POST        | `status`, `search`, `page`, `size`; or `DeductionInput`              | page of `DeductionSet`; `DeductionDetail`             | `PERCENT_TOO_HIGH`                     |
| `/deductions/summary`                              | GET              |                                                                      | `DeductionSummary`                                    |                                        |
| `/deductions/preview`                              | POST             | `gross`, `entries`                                                   | `FinancePreview`                                      |                                        |
| `/deductions/{id}`                                 | GET, PUT         | `DeductionInput` on PUT                                              | `DeductionDetail`                                     | 404, `PERCENT_TOO_HIGH`                |
| `/deductions/{id}/archive`                         | POST             | none                                                                 | `DeductionDetail`                                     |                                        |
| `/reports/revenue`, `/earnings`, `/collections`    | GET              | `from`, `to`, `patientId`                                            | `RevenueReport`, `EarningsReport`, `CollectionReport` |                                        |
| `/reports/{report}/export`                         | GET              | `report` (revenue, earnings, collections), `from`, `to`, `patientId` | CSV                                                   |                                        |

`page` counts from 0. Patients, staff types and pay bands for dropdowns come
from the existing `pickersQueries.options(...)`, at most 200 active names each.
Family members come from the existing patients call
`/tenant/patients/{patientId}/family`, which needs `PATIENT_CARE.read`.

**Value sourcing** (values that are not plain fields, or whose stub field has no
match in the API):

| Where              | Value                             | Source                                                                                                                                                                                                                                                                                 |
| ------------------ | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every list         | Figures                           | The `summary` call. Never counted from the rows                                                                                                                                                                                                                                        |
| Every record       | History title, who and when       | `Activity.event`, `actorName` ("System" when missing), `at`, and `note` below. An event in capitals goes through `humanizeEnum`                                                                                                                                                        |
| Every page         | A picture, role or patient code   | Not in the API. Initials from the name, and no role or code                                                                                                                                                                                                                            |
| Every page         | "Today" and "yesterday"           | The calendar day in Lagos, from `toIsoDate`                                                                                                                                                                                                                                            |
| Every page         | Money                             | `formatMoney` on the API's number. A missing amount shows "Not recorded", never 0                                                                                                                                                                                                      |
| Every page         | Unknown status or word            | Plain grey words from `humanizeEnum`                                                                                                                                                                                                                                                   |
| Every page         | Links                             | `visitId` to `/visits/{id}` with `VISITS_OPERATIONS.read`, `patientId` to `/patients/{id}` with `PATIENT_CARE.read`. No carer links until the staff pages use the API                                                                                                                  |
| After an action    | Who acted first                   | The newest history `actorName`, else "someone else"                                                                                                                                                                                                                                    |
| Settlement cards   | The period                        | The list's `from` and `to`. With none, the API uses this month so far, so the cards say "This month so far"                                                                                                                                                                            |
| Settlement cards   | Hold hint                         | The count of disputed visits has no source, so the hint is "Paused until resolved"                                                                                                                                                                                                     |
| Visit              | Deduction percent                 | Not in the API. Only the name and amount show                                                                                                                                                                                                                                          |
| Visit              | Payout card                       | `earning.net`, `payoutReference` linked by `payoutId`, `payoutStatus`, `settledAt`. No `payoutId`: "Not in a payout yet"                                                                                                                                                               |
| Visit              | Why it failed                     | `failureReason`: "The patient did not confirm the visit", "The visit was not started", "No care time was recorded", "Rejected by an admin"                                                                                                                                             |
| Visit              | No pay band                       | `payBandMissing`: "No pay band. The default rate was used."                                                                                                                                                                                                                            |
| Visit              | Dispute                           | `dispute.raisedByName`, `raisedAt`, `reason`, `details`, `amountOnHold`. `source` shows "Held by an admin" or "Raised by the carer"                                                                                                                                                    |
| Recalculate        | Band names, proposed figures      | `pickersQueries.options("pay-bands")`, and the `Calculation` from the preview                                                                                                                                                                                                          |
| Payout cards       | Wallet, deductions, net, hold     | `walletBalance`, `deductions`, `paid`, `onHold`. The hint under net credited is `pending`, "still pending"                                                                                                                                                                             |
| Payout card (row)  | Schedule, bank, amount            | `frequency`, `bankName` with `accountMasked`, and `amount`, which replaces the carer's wallet balance                                                                                                                                                                                  |
| Payout             | Method, transfer reference        | Not in the API, so both go. `visits` fills a new table of the visits it pays, each linked to its settlement                                                                                                                                                                            |
| Payout             | Update bank details               | No finance endpoint, so the button goes. A line says the carer adds the account in the app                                                                                                                                                                                             |
| Run payouts        | Amount not in a payout            | `PayoutSummary.walletBalance`, labelled "Not in a payout yet, all dates", because the API cannot total up to a date                                                                                                                                                                    |
| Run payouts        | Skipped carers                    | `RunResult.skipped`. `NO_BANK_ACCOUNT` shows "No bank account yet"                                                                                                                                                                                                                     |
| Mandate            | Care plan, gateway ref, bank code | Not in the API, so they go                                                                                                                                                                                                                                                             |
| Mandate            | Newest collection                 | The one in `collections` with the latest `periodStart`, then the latest `attemptedAt`. None: "No collections yet"                                                                                                                                                                      |
| Mandate            | Amount collected                  | The newest collection's `amount` when Successful, else "Nothing received for this period"                                                                                                                                                                                              |
| Mandate            | Linked invoice                    | `Collection.invoiceId`, shown as "View invoice"                                                                                                                                                                                                                                        |
| Run collection     | Patients, total, cycle            | `EligibleList.mandates` and `total`. The bank is not in this list, so `dueOn` takes its place. The cycle name is the month of today in Lagos                                                                                                                                           |
| Direct debit cards | Counts of debits                  | Not in the API, so the hint is "This month so far"                                                                                                                                                                                                                                     |
| Invoice cards      | Labels and hints                  | `outstanding`, `overdue`, `paid`. "Gross earnings" becomes "Outstanding". Overdue and Paid show `overdueCount` and `paidCount`. Outstanding has no count, because the docs do not say whether `sentCount` includes overdue ones. Its hint is "Sent and not yet paid"                   |
| Invoice sheet      | Number, issue date                | New: "Given when saved" and today. Saved: `reference` and `createdAt`                                                                                                                                                                                                                  |
| Invoice sheet      | Billed by, billed to              | `createdByName`, else the signed in admin's name. `recipientName` and `contactEmail`; before saving, the picked name, and the email only for a family member                                                                                                                           |
| Invoice sheet      | Total before saving               | Quantity times unit rate for each line, rounded to kobo, then added. After saving, `total` and each `amount`                                                                                                                                                                           |
| Invoice form       | Service suggestions               | A fixed list of four names in `features/finance/rules.ts`: Post-discharge care, Care visits, Night care, Physiotherapy session. Units go                                                                                                                                               |
| Edit draft         | The family member chosen before   | The API does not return their id. Match `recipientName` to a registered member; no single match means the admin chooses again                                                                                                                                                          |
| Edit draft         | The lines                         | `InvoiceDetail.items`: `description` fills `type`, `quantity` stays, `unitPrice` fills `unitRate`. A missing value starts empty and must be filled                                                                                                                                     |
| Pay band           | Rate history status               | `current` shows Current. A later `effectiveDate` than today shows Scheduled. Others show Superseded                                                                                                                                                                                    |
| Pay band           | Policy, assigned staff            | `earningsPolicy`, hidden when missing, and the `staffAssigned` count. The pictures and the description have no source, so they go                                                                                                                                                      |
| Deductions         | Cards and states                  | `staffTypesCovered`, `active`, `scheduled`. There is no Draft, so Scheduled takes its card and tab                                                                                                                                                                                     |
| Deduction form     | Preview                           | The `/deductions/preview` answer for the sample amount, asked 400 ms after typing stops and only while the entries are valid. On the record page, the same with the saved entries, only with `FINANCE.write` because it is a POST. If it is refused or fails, only the preview says so |
| Reports            | `from` and `to`                   | `to` is today. `from` is Monday of this week, day 1 of this month, or day 1 of this quarter. The page shows the report's own `from` and `to`                                                                                                                                           |
| Reports            | Chart points                      | `FinancePoint` is one per month, labelled with the month of `date`, and the table caption says "by month". A week or month gives one or two points and a quarter up to three, so both charts use bars                                                                                  |
| Reports            | Status words                      | PAID, PARTLY_PAID and UNPAID for both revenue and payouts, replacing the longer Figma words                                                                                                                                                                                            |
| Revenue report     | Invoice count                     | The sum of `rows.invoices`, as the report is not paged                                                                                                                                                                                                                                 |
| Earnings report    | Third card and chart              | `net` is labelled "Total net earnings", since it may not be paid yet. `paidOut` has its own column. Deductions in the chart are `first` minus `second`                                                                                                                                 |
| Collection report  | Outcome split, success rate       | Counts of attempts, not amounts: `successful`, `failed`, `pending`. `successRate` and `realizationPercent` run from 0 to 100 (`ASSUMED:`)                                                                                                                                              |
| Collection report  | Cards, rows, reasons              | Cards: `attempts`, `successfulVolume` (the only amount) and `successRate`. Row columns: `attempts`, `successful` and `failed` as counts, `lastFailureReason`, `successRate`. Reasons rank by `count`. All other NGN wording goes                                                       |
| Page exports       | Payouts columns                   | `reference`, `carerName`, `status`, `frequency`, `periodStart`, `periodEnd`, `bankName`, `accountMasked`, `amount`, `failureReason`                                                                                                                                                    |
| Page exports       | Mandates columns                  | `reference`, `patientName`, `status`, `createdAt`, `amount`, `frequency`, `nextDebitOn`, `lastCollectionOn`, `lastCollectionStatus`                                                                                                                                                    |

**Key rules**:

- _No money moves here._ Success messages say what was recorded, never that
  money was sent or collected. The Figma wording of Run Direct Debit Collection
  stays. Run payouts has no Figma, so its window says "This creates one pending
  payout per carer. Record each result after you send the money."
- _One record (AC-5, AC-6)._ Use `readFresh`, and the `decide` and `sendOnce`
  helpers in `features/clinical/lib/saving.ts`. Move them to `lib/saving.ts`
  first, so both areas share one copy, and let the caller give the notice title.
  The read comes after the confirmation, not before. The state each action needs
  is in the table below. A 409 reads the record again and shows it.
- _What counts as a lost answer._ For every finance save: a network failure, a
  timeout or any 5xx. The shared helper counts only 502 and 504 today, so give
  it an option for any 5xx and leave clinical as it is.
- _A deleted draft._ A 404 when a draft is read before or after an action means
  "This draft was deleted". Say so and return to the list. After a lost delete,
  that 404 confirms the delete worked.

| Action                              | Goes ahead only while                                                     |
| ----------------------------------- | ------------------------------------------------------------------------- |
| Flag for dispute                    | Pending, with no `payoutId`                                               |
| Resolve dispute                     | Disputed                                                                  |
| Recalculate                         | Pending, with no `payoutId`, `payBandMissing` still true                  |
| Record payout result                | Payout Pending, amount unchanged                                          |
| Activate mandate                    | Mandate Pending                                                           |
| Cancel mandate                      | Mandate not Cancelled                                                     |
| Record collection result            | That collection Pending, `attempts` unchanged                             |
| Retry collection                    | That collection Failed, `attempts` unchanged, mandate Active (`ASSUMED:`) |
| Convert collection                  | That collection Failed, amount unchanged. Allowed on a cancelled mandate  |
| Send or delete a draft              | Draft, and its values as shown                                            |
| Archive a pay band or deduction set | Not archived                                                              |

- _Runs (AC-16)._ Keep a marker in Redux from just before sending, in
  `features/finance/reducer/runsSlice.ts`, following `paymentsSlice`. Key it by
  organisation (`tenantSlug`, else `organisationName`, from the signed in admin)
  and by run, so another organisation in the same tab is not affected. It is
  "sending" first, which disables Run and offers no tick. An answer clears it. A
  lost answer makes it "unanswered", reloads the lists and figures, and blocks
  the run until the admin ticks "I checked the list and want to run it again".
  Before a collection run, read `/mandates/eligible` again. If the list or total
  changed, show the new one and ask again.
- _Creating with a lost answer._ Keep the form. Say it may have been saved and
  link to the list. An invoice or deduction set needs the same tick before one
  is sent again, because the API has no duplicate check for them. Their markers
  live in `runsSlice` too, so leaving the form does not clear them. Mandates and
  pay bands are protected by `MANDATE_EXISTS` and `NAME_IN_USE`.
- _Sending a draft._ The record page offers Edit, Delete and Review & Send. Its
  sheet keeps Send Invoice (`POST /send`) and drops Save as Draft. The edit page
  sends PUT with `send: false`. Only a new invoice offers both choices.
- _Clash check (AC-26)._ Use `readFresh`, `useClash` and `ClashDialog`. Compare
  every value the form can change. A record archived, or an invoice no longer a
  draft, offers only Reload.
- _Pay band rate._ The form starts from, and compares with, the `rateHistory`
  entry marked `current`, else `payBand.hourlyRate`. The date field shows when
  adding, and when the rate changed. If the rate is the same, `effectiveDate` is
  left out. After Save anyway with a rate the admin did not change, send the
  newest current rate, so a colleague's new rate stays. Always send the full
  `staffTypeIds`. Archiving says that staff on the band keep the rate and it can
  no longer be chosen.
- _Deduction start day._ Today or later (`ASSUMED:`). When editing, an old date
  may stay unchanged.
- _Archived records_ show no Edit or Archive. When editing, a staff type that is
  no longer in the picker stays as a choice, by its saved name.
- _Recipient._ Only family members with status REGISTERED count. None: Family is
  unavailable, with the reason. Two: choose one. Without `PATIENT_CARE.read`, or
  when that call fails, Family stays available and the server's
  `NO_FAMILY_MEMBER` shows beside the field.
- _After a save._ Put the answer in the record's cache, and ask for that
  section's lists and figures again. A dispute, payout run or payout result also
  refreshes both settlements and payouts. A converted collection refreshes
  invoices. A pay band or recalculation refreshes the pay band picker.
- _Freshness._ Every page loads fresh when opened. There is no timer, and a
  background refresh never clears typed text.
- _Limits that are ours, marked `ASSUMED:`._ Reasons and notes 10 to 500
  characters, bank and account name 100, pay band name 60, deduction name 40,
  service name 100. Amounts are above 0 with at most 2 decimals. The first debit
  is today or later. If the server refuses a value, its message shows by the
  field.
- _Page sizes_ stay as built: 10 rows, and 9 payout cards.
- _Addresses._ The record pages become `[visitId]` or `[id]`, because the API
  looks records up by id. `/finance/invoices/edit/[id]` is new and needs
  `FINANCE.write` in `ROUTE_PERMISSIONS`, like the deductions edit page.
- _Shared pieces._ Other areas import `FinanceBits` and `FinanceTable`, so both
  stay.

**Security model** (Nigeria Data Protection Act, NDPA; the portal handles bank
details but never card data):

- The server enforces permissions and keeps records inside their organisation.
  The portal only hides controls. One person can both run and record a payout.
- Names, search text, reasons and account numbers never go into the URL or logs.
  Record ids may be in the URL.
- The full account number lives only in the register form. It is cleared when
  the window closes, never kept in Redux or a cache, and its field turns browser
  autofill off. Everywhere else shows `accountMasked`.
- Notes on a dispute and the reason on a failed payout reach the carer, so each
  form says so before anyone types.
- An audit trail of every money action is required. The server must keep it. The
  history on each record shows it.

**Configuration required**: no new variables. A new `finance` endpoint group
joins `lib/api/groups.ts`. With `NEXT_PUBLIC_API_REAL=all`, it goes to the real
backend at once.

**Critical test scenarios**:

- Run payouts, see one created and one skipped, record the first as Processed,
  and see its visits Settled, verifies **AC-14**, **AC-15**
- The answer to a payout run is lost: one request was sent, and Run stays
  blocked until the tick, also after leaving the page, verifies **AC-6**,
  **AC-16**
- A colleague records a payout as Failed while the window is open: nothing is
  sent and the page shows Failed, verifies **AC-5**
- The read before an action fails: nothing is sent and the note stays, verifies
  **AC-5**
- A reader sees no control, and opening an edit address is refused, verifies
  **AC-1**, **AC-4**
- Access is refused during a refresh: no name or amount stays, verifies **AC-3**
- Resolving with no choice, or no note, sends nothing. Reject asks again,
  verifies **AC-10**
- Choosing another band after a preview disables Recalculate until its own
  preview loads, verifies **AC-11**
- A failed visit has no retry, and a visit in a payout has no flag button,
  verifies **AC-9**, **AC-12**
- Recording a failed collection without a reason sends nothing. Converting it
  links the invoice, verifies **AC-19**
- A payout run is still being sent and the admin leaves and returns: Run is
  disabled with no tick. A 500 then blocks it until the tick, verifies **AC-16**
- A 500 after creating an invoice blocks a second one until the tick, also after
  reopening the form, verifies **AC-6**, **AC-22**
- An older failed collection can be converted while a newer one is Pending,
  verifies **AC-18**, **AC-19**
- A patient with no registered family, one and two, verifies **AC-22**
- A draft sent by a colleague during an edit offers only Reload, verifies
  **AC-23**, **AC-26**
- Near midnight in Lagos, with the browser in another time zone, yesterday, this
  week and this month use the Lagos day, verifies **AC-14**, **AC-27**

## Build plan

Earnings settlement comes first as the thin thread through API call, mock,
screen and test. Each later step adds one strand the same way, and deletes its
stub.

1. Move the save helpers to `lib/saving.ts`. Add the `finance` group, its mock
   handlers and `features/finance/types.ts` with key tests. Connect the
   settlement list, figures, filters and export, satisfies **AC-1**, **AC-2**,
   **AC-3**, **AC-7**
2. Visit record by id: payout card, failed reasons, flag, resolve and
   recalculate, satisfies **AC-4**, **AC-5**, **AC-6**, **AC-8** to **AC-12**
3. Payout list and record, recording a result, then Run payouts with the lost
   answer block, satisfies **AC-13** to **AC-16**
4. Mandate list and record, register, activate and cancel, satisfies **AC-17**,
   **AC-18**, **AC-21**
5. Collections: run, record result, retry and convert, satisfies **AC-16**,
   **AC-19**, **AC-20**
6. Invoice list, record and create, then edit, delete and send a draft,
   satisfies **AC-22**, **AC-23**, **AC-26**
7. Pay bands, with the rate start day, satisfies **AC-24**, **AC-26**
8. Deductions, with the notice and the API preview, satisfies **AC-25**,
   **AC-26**
9. The three reports, their dates and export, satisfies **AC-27**
10. Delete what is left of `features/finance/stubs/`, and write `verify.md` for
    these criteria, satisfies **AC-1** to **AC-27**
11. Try every page on the live API with a tenant login, and every action on test
    records only, since carers and patients are told. Release waits for this,
    satisfies **AC-1** to **AC-27**

## Code area

- `features/finance/**`, `app/(admin)/finance/**`
- `lib/saving.ts`, moved from `features/clinical/lib/saving.ts`
- `mocks/handlers/finance.ts`, `mocks/fixtures/finance.ts`, `mocks/store.ts`
- `lib/api/groups.ts`, `mocks/handlers/index.ts`, `redux/store.ts`,
  `features/permissions/routes.ts`

## Consequences

**Positive**:

- A payout or collection can be finished in the portal, from run to result.
- A lost answer no longer invites a second run or a second invoice.
- No screen shows a balance, number or promise that the API cannot back up.

**Negative / tradeoffs**:

- The portal trusts what finance records. Nothing checks it against the bank.
- "Confirm & Execute Run" and "Automated Bank Debit Batch" can still read as if
  the bank is debited. You chose to keep the Figma words, so only the message
  after the run makes this clear.
- One person can run a payout and record it as paid.
- The check before sending is best effort. Two saves in the same second can
  still collide until the server refuses the second one.
- A reload of the browser tab clears the block after a lost run.
- Admins can spend time on deduction sets that do not change anyone's pay.
- Several screens now differ from the Figma, and three windows have no design:
  Run payouts, Record result and Register mandate.

**Neutral**:

- `/payroll`, `/fx` and `/gateways` stay reachable by URL and are not part of
  this.

## Follow-up

Questions and requests for the backend team:

- [ ] Will deduction sets ever apply to carer pay? If not, reconsider the page.
- [ ] Refuse a second payout result or collection result with a 409.
- [ ] Accept an idempotency key (a code that stops a repeat request from acting
      twice) on both runs and on creating an invoice.
- [ ] Confirm what happens to an unpaid balance when a mandate is cancelled, and
      whether the family is told.
- [ ] Confirm that retry returns a collection to Pending, and whether a pending
      mandate can be cancelled.
- [ ] Give a preview of a payout run up to a date.
- [ ] Add a payouts export and a mandates export, and date filters for payouts
      and mandates.
- [ ] Return `familyMemberId` on an invoice.
- [ ] Confirm that saving a pay band with the same rate and no date leaves a
      scheduled rate alone.
- [ ] Confirm whether `sentCount` includes overdue invoices, and whether the
      deduction preview needs Write.
- [ ] Confirm which date the settlement and invoice filters read, and whether
      `successRate` and `realizationPercent` run from 0 to 100.
- [ ] Confirm any length limits on notes, reasons and names.
- [ ] Consider refusing a payout result from the person who ran the payout.

Others:

- [ ] Ask the designer to review the changed screens and the three windows with
      no design.
- [ ] Add carer links when the staff pages use the API.
