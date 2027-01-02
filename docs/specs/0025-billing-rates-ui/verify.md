# Verify: Billing rates · spec 0025 · updated 2027-01-02

Try these on the mock API first. On the real API a rate that starts today cannot
be cancelled, so use a test plan there. Steps marked "two windows" need a second
Super Admin window on the same plan, so they need the real API.

## UI / manual

Signed in as a Super Admin:

- [ ] Open Billings from the sidebar. Three figures show, then one row for each
      plan. The hint under Affected tenants says "On plans with a scheduled
      change" (AC-1, AC-2, AC-18)
- [ ] Choose an Effective Date Range that starts and ends on rate dates. Both
      rows stay. Clear it, and every row returns (AC-3)
- [ ] With a rate on every plan, Configure Billing Rate is greyed out and says
      why (AC-4)
- [ ] With no rates, the empty state shows (AC-9)
- [ ] Configure a plan with no rate. Submit with boxes missing: each says what
      is wrong. ₦0 and two decimals are accepted. A past day cannot be saved
      (AC-4)
- [ ] Start that first rate today on a plan with organisations. "Start this
      price today?" lists all four prices (AC-10)
- [ ] Open a plan. The current rate, the waiting change and every version show,
      newest first (AC-5)
- [ ] Press Update Rate. The button is greyed out with "Change at least one
      price first". A date alone, or the same amount typed another way, keeps it
      greyed out. Another amount or an empty box does not (AC-6)
- [ ] Type an annual fee above twelve monthly fees. The hint shows, and you can
      still save. At exactly twelve it does not show (AC-11)
- [ ] Save with a later date. No question opens, the change waits, and Cancel
      Scheduled Rate takes the place of Update Rate (AC-6, AC-7, AC-10)
- [ ] Cancel the waiting change. It asks first, and the current rate stays
      (AC-7, AC-15)
- [ ] Save with today's date on a plan with organisations. "Change this price
      today?" names how many and lists only the changed prices. Cancel keeps the
      form. Start today saves once (AC-10)
- [ ] Do the same on a plan with no organisations. No question opens (AC-10)
- [ ] Give an archived plan a look: it is marked Archived in the table, on its
      page, and as "(Archived)" in the Configure list (AC-12)
- [ ] Two windows: change the rate in one, then save in the other. It asks
      whether to reload or save anyway (AC-13)
- [ ] Two windows: schedule a change in one, then save in the other. Only Reload
      is offered (AC-13)
- [ ] Two windows: set the same prices from another date in both. The second
      says "This plan already has these prices" (AC-14)
- [ ] Two windows: cancel a waiting change and schedule another in one, then
      cancel in the other. It says someone else changed it, and removes nothing
      (AC-15)
- [ ] Go offline after opening a form, then save. Nothing is sent, and what you
      typed stays, with the chosen plan (AC-13, AC-16)
- [ ] Leave "Change this price today?" open past midnight in Lagos, then press
      Start today. Nothing is sent, and the date box says "Choose today or a
      later date" (AC-19)
- [ ] No text says when an organisation is charged, or that it was told (AC-18)

Signed in as others:

- [ ] A platform admin who may only read sees the rates and no configure, update
      or cancel control (AC-8)
- [ ] A platform admin without the permission sees access denied, and a tenant
      admin cannot open `/billing` (AC-1, AC-17)
- [ ] An unknown plan address shows the not found page (AC-1)

Against the real API, before release:

- [ ] Repeat the steps above with a Super Admin login. Check that an old rate
      with an empty overage shows as not available, and "from not set to" in the
      question (AC-5, AC-10)
- [ ] Get the backend's answers on when organisations pay, and whose "today"
      counts (AC-18, AC-19)

## Commands

- [ ] `npx vitest run features/billing mocks/handlers/billingRates.test.ts`
- [ ] `npx tsc --noEmit`
- [ ] `npx eslint features/billing`
- [ ] `yarn build`

## Acceptance criteria coverage

| Criterion | Steps above                           | Tests (`features/billing`)                            |
| --------- | ------------------------------------- | ----------------------------------------------------- |
| AC-1      | Sidebar, other roles, unknown plan    | `BillingRatesScreen`, `BillingRateDetailScreen`       |
| AC-2      | Figures and rows                      | `BillingRatesScreen`                                  |
| AC-3      | Date range                            | `BillingRatesScreen`, `EffectiveDateFilter`           |
| AC-4      | Greyed out, missing boxes             | `BillingRatesScreen`, `useBillingRateController`      |
| AC-5      | Plan page                             | `BillingRateDetailScreen`                             |
| AC-6      | Update button, later date             | `useBillingRateController`, `BillingRateDetailScreen` |
| AC-7      | Later date, cancel                    | `BillingRateDetailScreen`                             |
| AC-8      | Read only admin                       | Both screens                                          |
| AC-9      | No rates                              | `BillingRatesScreen`                                  |
| AC-10     | Starts today, later, no organisations | Both screens, `rates`                                 |
| AC-11     | Annual fee hint                       | `useBillingRateController`, `rates`                   |
| AC-12     | Archived marks                        | Both screens                                          |
| AC-13     | Two windows, offline                  | `BillingRateDetailScreen`                             |
| AC-14     | Same prices                           | `BillingRateDetailScreen`, `rates`                    |
| AC-15     | Cancel, two windows                   | `BillingRateDetailScreen`                             |
| AC-16     | Offline                               | Both screens, `useBillingRateController`              |
| AC-17     | Access denied                         | `BillingRatesScreen`                                  |
| AC-18     | No promises in the text               | By eye                                                |
| AC-19     | Past midnight                         | `BillingRateDetailScreen`                             |
