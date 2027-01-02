# 0025. Billing rates, what a plan costs and from when

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins set what each subscription plan costs on the Billings pages. A rate
is two fees, two overage charges (the extra cost for each patient or carer over
the plan's limit) and the day it starts. It can start today or wait as one
scheduled change. The pages are built and connected to the API. This spec
confirms that build and adds a question before a price changes today, a few
guards against mistakes, and wording that promises only what we know is true.

## Requirements

**User stories**:

- As a Super Admin, I want to set a plan's price from a chosen day, so that a
  change can be prepared ahead of time.
- As a Super Admin, I want to see what a price change does before it starts
  today, so that a typing mistake does not reach organisations.
- As a Super Admin, I want to see every past price of a plan, and who set it.
- As a platform admin who may only read, I want to see the rates without
  controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: A platform admin with `SUBSCRIPTION_BILLING.read` sees Billings in
  the sidebar and can open `/billing` and `/billing/[planId]`. Nobody on the
  tenant portal can. An unknown plan shows the not found page.
- **AC-2** _(changed)_: The page shows configured plans, scheduled changes and
  affected tenants, then one row for each plan, ten to a page. A row shows the
  rate in effect, or the first rate if that is still waiting. The hint under
  affected tenants says "On plans with a scheduled change".
- **AC-3**: Effective Date Range keeps only the rows whose rate starts within
  it, both ends included, and can be cleared.
- **AC-4**: Configure Billing Rate offers only plans with no rate in effect and
  none waiting. When there are none, it is greyed out and says why. All four
  figures and the date are required. A figure may be ₦0, with up to two
  decimals. The date is today or later, by the calendar in Lagos. Each missing
  or wrong value is explained beside its box.
- **AC-5**: A plan's page shows its current rate, the waiting change and every
  version, newest first, each with a status. An empty part says so.
- **AC-6** _(changed)_: Update Rate opens with the current figures and an empty
  date. A later date schedules the change, and today's date replaces the rate at
  once. The button stays greyed out until at least one of the four figures
  differs. The date alone is not a change. Amounts are compared as numbers, so
  "450000" and "₦450,000" are the same. An empty or wrong box counts as
  different, so its error can show. An empty figure on an old rate is not ₦0, so
  filling it in is a change. When a fresh read finds a newer current rate and
  the form stays open, the button compares with that one from then on.
- **AC-7**: One change can wait at a time, so Cancel Scheduled Rate takes the
  place of Update Rate. It asks first, removes the waiting version, and leaves
  the current rate as it is. A mistake in a waiting rate is fixed by cancelling
  it and entering a new one.
- **AC-8**: Without `SUBSCRIPTION_BILLING.write`, no configure, update or cancel
  control shows.
- **AC-9**: With no rates, the Figma empty state shows, and the figures show
  what the API sends.
- **AC-10** _(new)_: Before a rate that starts today is sent for a plan with
  organisations on it, a question opens. It names how many organisations are on
  the plan and lists each figure that changes, from and to. When the fresh read
  has no current rate, it is a first rate, and all four figures are listed.
  Cancel returns to the form with everything kept. A later date, or a plan with
  no organisations, saves with no question. After the admin confirms, the rate
  is read once more. If it changed while the question was open, the checks start
  again.
- **AC-11** _(new)_: When the annual fee is more than twelve monthly fees, a
  hint under the Annual Fee box says so. It never blocks saving. Exactly twelve
  shows no hint, also with kobo, so the amounts are compared in whole kobo.
- **AC-12** _(new)_: An archived plan can have a rate, and is marked Archived in
  the table, in the plan list of Configure Billing Rate, and on its own page.
- **AC-13**: Before a save, the rate is read again. If the plan already has this
  exact rate, an earlier save went through, so it counts as saved and nothing is
  sent. If a change is already waiting, only Reload is offered. If someone else
  changed the current rate, the page asks whether to reload or save anyway. If
  the read fails, nothing is sent.
- **AC-14** _(new)_: If that read shows the plan already charges these four
  figures from another date, the save is refused with "This plan already has
  these prices" and nothing is sent. With the same date too, AC-13 counts it as
  saved.
- **AC-15** _(changed)_: Cancelling reads the rate again first, and removes only
  the change the admin was asked about. If another change is waiting in its
  place, or it has taken effect, nothing is sent and the page says so and shows
  the newest rate. If it is gone and nothing waits, it counts as cancelled,
  because an earlier cancel may have gone through with its answer lost. After
  any refused cancel, the rate is read again.
- **AC-16** _(changed)_: When no answer comes back, or the server answers with
  any 5xx, the page says it could not confirm the change, reads the rates again,
  and never sends the change twice by itself. What was typed stays, and so does
  the chosen plan, even when the plan now has a rate and would no longer be
  offered. A refused value shows beside its box, or in a toast when it is about
  no box.
- **AC-17**: Loading, error and access denied each have their own state.
- **AC-18** _(new)_: No text on these pages says when an organisation is charged
  the new price, or that it was told about it, until the backend team confirms
  how that works.
- **AC-19** _(new)_: The date is checked again just before sending. If the day
  has passed in Lagos while the form or a question was open, nothing is sent and
  the date box says "Choose today or a later date".

Out of scope: telling organisations about a change, a price for one organisation
only, a second admin's approval, and a minimum notice period.

## Decision

**Chosen option**: Option 2: Keep the live model and close its gaps

Keep separate rates with a start date, as the Figma and the API have them, and
ask before a price changes the same day.

**Exact wording** (new or changed text):

| Where                                 | Text                                                                                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hint under Affected tenants           | "On plans with a scheduled change"                                                                                                                          |
| Hint under Annual Fee                 | "This is more than 12 monthly fees (₦5,400,000)." with twelve times the typed monthly fee                                                                   |
| Update button, greyed out             | "Change at least one price first"                                                                                                                           |
| Same prices, after the fresh read     | Toast: "This plan already has these prices"                                                                                                                 |
| Starts today, title                   | "Change this price today?", or "Start this price today?" for a first rate                                                                                   |
| Starts today, one organisation        | "1 organisation is on this plan. The rate starts today and cannot be cancelled."                                                                            |
| Starts today, several                 | "{count} organisations are on this plan. The rate starts today and cannot be cancelled."                                                                    |
| Starts today, one line per figure     | "Monthly fee: from ₦450,000 to ₦500,000". The others read "Annual fee", "Overage per patient" and "Overage per carer". A first rate: "Monthly fee: ₦75,000" |
| Starts today, a figure that was empty | "Overage per carer: from not set to ₦600"                                                                                                                   |
| Starts today, buttons                 | "Cancel" and "Start today"                                                                                                                                  |
| Archived plan, table and page         | The neutral "Archived" badge, as on the plan cards                                                                                                          |
| Archived plan, in the Configure list  | "{name} (Archived)"                                                                                                                                         |
| Update dialog, description            | "The new rate starts on the effective date." It said "Changes apply from the effective date forward"                                                        |
| Cancelling a rate that took effect    | "This rate has already started"                                                                                                                             |
| Plan page, no rate and none waiting   | "Configure a rate to set this plan's price." It said "to start billing for this plan"                                                                       |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing new. The server owns both records
(`features/billing/types.ts`, `features/plans/types.ts`).

| `PlanRate` field                                                  | Type                            | Empty?                                | Who sets it |
| ----------------------------------------------------------------- | ------------------------------- | ------------------------------------- | ----------- |
| `id`                                                              | uuid                            | no                                    | server      |
| `planId`, `planName`                                              | uuid, text                      | the contract allows it                | server      |
| `monthlyFee`, `annualFee`, `overagePerPatient`, `overagePerCarer` | naira, two decimals at most     | may be, on old rows; never sent empty | the form    |
| `effectiveDate`                                                   | calendar day                    | may be, on old rows; never sent empty | the form    |
| `status`                                                          | ACTIVE, SCHEDULED or SUPERSEDED | no                                    | server      |
| `updatedByName`, `updatedAt`                                      | text, date time                 | the contract allows it                | server      |

One plan has many rates: at most one ACTIVE, at most one SCHEDULED, any number
SUPERSEDED. One plan has many tenants. A plan's own `monthlyFee` and `annualFee`
are empty until a rate is in effect.

**State transitions**: saved with a later date → SCHEDULED. Saved with today's
date → ACTIVE, and the rate before it → SUPERSEDED. SCHEDULED → ACTIVE when its
day comes, done by the server. SCHEDULED → removed (Cancel Scheduled Rate). An
ACTIVE rate is only ever replaced, never cancelled.

**API surface** (all under `/api/v1/admin`, bearer token, platform portal):

| Endpoint                                | Method | Input                                   | Output               | Permission                   | Key errors                                         |
| --------------------------------------- | ------ | --------------------------------------- | -------------------- | ---------------------------- | -------------------------------------------------- |
| `/sys/billing-rates`                    | GET    | `status` (one), `page`, `size`          | page of `PlanRate`   | `SUBSCRIPTION_BILLING.read`  | 401, 403                                           |
| `/sys/billing-rates/summary`            | GET    | none                                    | `RateCards`          | `SUBSCRIPTION_BILLING.read`  | 401, 403                                           |
| `/sys/billing-rates/{planId}`           | GET    | none                                    | `RateDetail`         | `SUBSCRIPTION_BILLING.read`  | 401, 403, 404                                      |
| `/sys/billing-rates/{planId}`           | POST   | four figures and the date, all required | the new `RateDetail` | `SUBSCRIPTION_BILLING.write` | 400 or 422 beside its box, 409 `ALREADY_SCHEDULED` |
| `/sys/billing-rates/{planId}/scheduled` | DELETE | none                                    | the new `RateDetail` | `SUBSCRIPTION_BILLING.write` | 404, 409                                           |
| `/sys/plans`                            | GET    | `status=ALL`                            | every `Plan`         | `SUBSCRIPTION_BILLING.read`  | 401, 403                                           |

Only `ALREADY_SCHEDULED` is in the contract. The other error statuses are
assumed.

**Order of a save**: check the form → read the plan's rate again → stop as saved
if it already has this exact rate → offer only Reload if a change is waiting →
refuse if the prices are the same → ask about someone else's change → ask about
a start today (AC-10) → send once. Cancel in either question sends nothing and
keeps the form.

After "Start today", read the rate once more. If the current or waiting rate
changed, go back to the first check after the read. Every save checks the date
once more just before it is sent (AC-19).

**Order of a cancel**: ask → read the plan's rate again → if the asked change
still waits, send once → if another change waits or the asked one is now the
current rate, send nothing and say so → if it is gone, count it as cancelled.

**Value sourcing**:

| Action        | Value                            | Source                                                                                                         |
| ------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Open the list | The three figures                | `GET /sys/billing-rates/summary`                                                                               |
| Open the list | One row for each plan            | Every page of ACTIVE and of SCHEDULED rates. A waiting rate is used only when the plan has no active one       |
| Open the list | Date filter and pages            | Made on the page from those rows, since the API lists one status at a time                                     |
| Open the list | The Archived badge               | `status` in `GET /sys/plans`, matched by `planId`. No badge while that read is missing                         |
| Configure     | Which plans are offered          | `GET /sys/plans`, without those that have a row                                                                |
| Plan page     | Everything shown                 | `GET /sys/billing-rates/{planId}`, with the Archived badge from its `plan.status`                              |
| Plan page     | Order of the history             | `effectiveDate`, then `updatedAt`, newest first, sorted on the page                                            |
| Save          | What "today" is                  | The browser's clock, turned into a Lagos day by `toIsoDate`                                                    |
| Save          | Whether a price differs          | In the form: compared with the rate it opened with. Just before sending: with the current rate just read again |
| Save          | The from figures in the question | The current rate just read again                                                                               |
| Save          | How many organisations           | `plan.assignedTenants` in that same read                                                                       |
| Save          | The annual fee hint              | Twelve times the typed monthly fee, shown only when both amounts are valid                                     |
| Save          | Whether it is a first rate       | No current rate in the fresh read, whatever the form opened with                                               |
| Save          | Whether the day has passed       | The Lagos day again, just before sending                                                                       |
| Cancel        | Which change is removed          | The waiting rate the question opened with, compared by `id`, figures and date                                  |
| Cancel        | Whether it took effect           | The current rate has the asked `id`, or the same figures and date                                              |

**Key invariants**:

- A price never changes the same day for organisations on a plan without the
  question (AC-10).
- An overage is never sent empty. ₦0 means no extra charge.
- One change waits at a time. The app checks first, but only the server can
  guarantee it.
- A change is never sent twice by itself, and a cancel never removes a change
  the admin did not see.
- The pages make no promise about invoices or notices (AC-18).

**Security model**: platform portal only. `SUBSCRIPTION_BILLING.read` opens the
pages and `SUBSCRIPTION_BILLING.write` shows the controls, the same permission
as editing plans. A custom platform role with those permissions gets in too. The
server checks both again. Rates hold no health data, and the only personal data
is the name of the admin who set one. The history is the record of who changed a
price. Writing to the audit log is the backend's job.

**Configuration required**: none. `NEXT_PUBLIC_API_REAL` takes the
`billingRates` group.

**Critical test scenarios**:

- Update a plan with organisations from today: the question lists only the
  figures that change, Cancel keeps the form, and confirming sends one save,
  verifies **AC-10**
- Configure a first rate from today on a plan with organisations: all four
  figures are listed, verifies **AC-10**
- Use a later date, or a plan with no organisations: no question, verifies
  **AC-10**
- Someone else changes the rate first: that question comes first, and the from
  figures come from their version, verifies **AC-10**, **AC-13**
- Change only the date: the button stays greyed out, verifies **AC-6**
- Someone else sets the same prices first: nothing is sent, verifies **AC-14**
- A save went through but its answer was lost: saving again sends nothing, asks
  nothing and blames nobody, verifies **AC-13**, **AC-16**
- Someone schedules a change first: only Reload is offered, verifies **AC-13**
- The waiting change was replaced: cancelling sends nothing, verifies **AC-15**
- An annual fee of twelve months shows no hint, and one naira more shows it and
  still saves, verifies **AC-11**
- An archived plan is marked in all three places, verifies **AC-12**
- A cancel went through but its answer was lost: cancelling again says it is
  cancelled and sends nothing, verifies **AC-15**, **AC-16**
- A first rate from the list loses its answer: the plan is still chosen in the
  form, verifies **AC-16**
- Someone else sets a new rate and the admin types the old figures back: the
  button works, verifies **AC-6**
- The rate changes while the "Start today" question is open: the checks start
  again, verifies **AC-10**
- The day ends in Lagos while the question is open: nothing is sent, verifies
  **AC-19**
- An old rate with an empty overage: typing ₦0 counts as a change, verifies
  **AC-6**, **AC-10**
- An admin without write access sees no controls, verifies **AC-8**

## Build plan

The thread through every layer is already built, so what is left thickens it one
strand at a time.

1. [x] Rate calls, queries, types and the mock `billingRates` group, satisfies
       **AC-2**, **AC-5**, **AC-17**
2. [x] The list page: figures, rows, date filter, pages and states, satisfies
       **AC-1**, **AC-3**, **AC-8**, **AC-9**, **AC-17**, and **AC-2** except
       the hint
3. [x] The plan page and its history, satisfies **AC-1**, **AC-5**, **AC-8**
4. [x] Configure and Update dialogs, satisfies **AC-4**, and **AC-6** except the
       date alone rule
5. [x] Cancel Scheduled Rate, satisfies **AC-7**, and **AC-15** except a lost
       answer
6. [x] Checks before saving and lost answers (`useRateActions`, `rates.ts`),
       satisfies **AC-13**, and **AC-16** except keeping the chosen plan
7. [x] Ask before a rate that starts today: work out the changed figures in
       `rates.ts`, open the question inside the dialog after the clash check,
       the way `PlanLossDialog` does for plans, then read the rate once more,
       satisfies **AC-10**
8. [x] Count only the four figures as a change, compared as numbers with the
       newest known rate, and refuse the same prices after the fresh read,
       satisfies **AC-6**, **AC-14**
9. [x] Check the date again just before sending, satisfies **AC-19**
10. [x] Make a repeated cancel count as cancelled, tell a rate that started
        apart from one that was replaced, and read again after any refusal,
        satisfies **AC-15**
11. [x] Keep the chosen plan in the Configure list while the dialog is open,
        satisfies **AC-16**
12. [x] The annual fee hint, satisfies **AC-11**
13. [x] The Archived badge in the table and on the plan page, and "(Archived)"
        in the Configure list, satisfies **AC-12**
14. [x] Change the three texts that promise notices or billing, satisfies
        **AC-2**, **AC-18**
15. [ ] Write `verify.md` for every criterion, and try the pages against the
        real API with a Super Admin login, satisfies **AC-1** to **AC-19**

## Consequences

**Positive**:

- A wrong price is seen before it reaches organisations.
- The history holds only real price changes.
- It matches the API, so none of the work left waits for the backend.

**Negative / tradeoffs**:

- A price that started today cannot be taken back. It can only be replaced, and
  both versions stay in the history.
- Fixing a waiting rate takes two steps, and the figures are typed again.
- Anyone who can edit plans can change prices, with no second pair of eyes.
- An admin is not told when organisations start to pay the new price, because
  nobody has settled it.
- The checks run in the browser. Two admins saving in the same moment can still
  cross.
- The list reads every active and waiting rate at once. That is fine for tens of
  plans, not for thousands.

**Neutral**:

- The question, the hint, the Archived mark and the reworded texts are not in
  the Figma.
- Taken as slips in the Figma: the Tenants breadcrumb, the envelope on the date
  box, "Overage per Care", and dates that contradict each other between frames.
- "Updated by" shows initials, because the contract has no photo.
- Popovers and tooltips now open above a dialog in the whole app. Before, the
  date picker opened behind it.

## Follow-up

- [ ] Ask the backend team when organisations already on a plan pay a new rate:
      from their next renewal, from the effective date, or never. **Settle this
      before release**, then say it in the question and on the plan page.
- [ ] Ask the backend team whether organisations are told about a scheduled
      change. If so, the Figma's hint can come back.
- [ ] Ask the backend team when a waiting rate takes effect, and whether the
      server's "today" is the day in Lagos. **Settle this before release**: if
      the days differ, a rate meant for later could start at once with no
      question.
- [ ] Ask the backend team whether Configured plans counts a plan whose first
      rate is still waiting. The table shows such a plan.
- [ ] Ask the backend team which error codes they send for a past date, an
      unknown plan, and cancelling when nothing is waiting.
- [ ] Try the pages against the real backend. So far they ran on mock data only.
- [ ] Tell product that the price is set on Billings, not on the plan form with
      a billing cycle warning, as the FRD says.
