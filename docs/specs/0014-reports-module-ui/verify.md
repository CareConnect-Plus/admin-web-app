# Verify: Reports module · spec 0014 · updated 2027-01-02

_Steps derived from spec 0014 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in with any
`@careconnect.test` email not in the stub table (Tenant Admin, every
permission). Names below are the mock data. AC-14 needs the live API and a real
tenant login._

## UI / manual

### Access

- [ ] Open the sidebar → Reports expands to Satisfaction rating and Operational
      & care; `/reports` opens `/reports/satisfaction` → AC-1
- [ ] Sign in as `kyc@careconnect.test` (no Reports) → no Reports group, and
      `/reports/operational` does not open → AC-1
- [ ] Sign in as `platform@careconnect.test` → no Reports group → AC-1

### Satisfaction rating

- [ ] Open the page → Last 7 days, Last 30 days (chosen), Last 90 days and
      Custom; no Filter by select → AC-2, AC-8
- [ ] Choose each period with the network panel open → `from` and `to` cover 7,
      30 and 90 days, and both count → AC-2
- [ ] Set the computer to a timezone behind Lagos, at an hour when Lagos is
      already on the next day → `to` is the day in Lagos → AC-2
- [ ] Choose Custom and pick two days → the dates, the address and every figure
      follow → AC-3, AC-12
- [ ] Pick exactly 365 days → accepted. Pick 366 → the toast "Choose 365 days or
      fewer.", and the dates on screen stay → AC-3
- [ ] Open a link with a custom range of 366 days, then one with `from=abc` →
      the last 14 days, with no message → AC-3
- [ ] Compare the average, its change and the average for the same number of
      days before → the change is the difference of the two rounded averages →
      AC-4
- [ ] Choose a range with no ratings in the days before it (365 days on the mock
      data) → the change is a dash → AC-4
- [ ] Look at the chart on Last 30 days → each rated day has a dot, and a day
      without ratings breaks the line → AC-5
- [ ] Hover a day, then read the hidden table with a screen reader → the same
      average and count, or "No ratings" → AC-5
- [ ] Look at Carer Rating Overview → 5 rows a page; Esther Taiwo reads "No
      ratings yet" → AC-6
- [ ] Go to page 2, choose Low rated, then All ratings → page 1 both times →
      AC-6, AC-12
- [ ] Go to page 2 on Last 30 days, then choose Custom → page 1 → AC-12
- [ ] On Last 90 days choose Low rated, then View visits → that carer's visits
      with patient, scheduled date, stars and feedback; one opens its visit →
      AC-7
- [ ] Sign in as `finance@careconnect.test` (no Visits) → no View visits → AC-7
- [ ] Pick a custom range more than 180 days ago → "No data available" and "No
      report available" → AC-13

### Operational & care

- [ ] Open the page → Visit summary for Last 30 days; the select offers Last 7
      days, Last 30 days and Last 90 days → AC-2, AC-9
- [ ] Open each of the five reports → four figures and its own table, 5 rows a
      page → AC-9
- [ ] On Visit summary, divide Missed visits by Total scheduled visits → the
      percentage under Missed visits → AC-9
- [ ] Make the mock summary leave out `missed` → a dash, no 0, and a notice that
      names Missed visits, for a read only admin too → AC-10
- [ ] Export Visit summary → `visit-summary-<from>-to-<to>.csv` with the days on
      screen, holding every row of the period → AC-11
- [ ] Reload with a slow network → Export CSV is off until the rows show → AC-11
- [ ] Choose Missed visits and Last 7 days, then export → "There is nothing to
      export for this period." and no file → AC-11
- [ ] Sign in as `readonly@careconnect.test` and export → the file downloads →
      AC-11
- [ ] Choose a report and a period, then refresh → the same report and period →
      AC-12

### Failures and removed access

- [ ] Make only `/satisfaction` answer 500 → the carers stay → AC-13
- [ ] Load a report, make its rows answer 500, and come back to the tab → the
      old rows stay, with a warning that says when they last loaded → AC-13
- [ ] Load a report, make its rows answer 403, and come back to the tab → access
      refused in place of the table, and no patient names → AC-13
- [ ] From there, choose another report and come back → the old rows do not
      flash up → AC-13

## Live API (before release)

- [ ] With a tenant login, open all five operational reports, each with at least
      one row → every figure and one full row match the records, units and
      percentages included → AC-14
- [ ] Look through every page of rows → the status words read well → AC-14
- [ ] For each missing detail notice → the records confirm there is no value;
      otherwise correct the name in `features/reports/lib/careFields.ts` → AC-14
- [ ] Open each exported file, and note whether rows carry record ids → AC-11,
      AC-14

## Commands

- [ ] `npx vitest run features/reports --exclude ".claude/**"` → all pass → AC-2
      to AC-13
- [ ] `npx tsc --noEmit -p .` → no errors
- [ ] `npx eslint features/reports mocks/handlers/reports.ts` → no errors

## Acceptance criteria coverage

- AC-1: Access · AC-2 to AC-8: Satisfaction rating · AC-9 to AC-12: Operational
  & care · AC-13: Failures and removed access · AC-14: Live API
