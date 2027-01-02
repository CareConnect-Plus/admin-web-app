# Verify: Operational Metrics on the live API · spec 0023 · updated 2027-01-02

_Steps derived from spec 0023 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The mock figures live in
`mocks/fixtures/metrics.ts`; change them there to see another state._

## UI / manual, on the mock server

- [ ] Open the sidebar → "Operational Metrics" sits between Platform Monitoring
      and Audit Logs and opens `/metrics` → AC-1
- [ ] Sign in as `auditor@careconnect.test` (no Platform Monitoring) → no
      Operational Metrics item, and opening `/metrics` is refused → AC-1
- [ ] Sign in at `/sign-in` as a Tenant Admin → no Operational Metrics item, and
      opening `/metrics` is refused → AC-1
- [ ] Open `/metrics?range=custom&from=2026-12-01&to=2026-12-10` → every card
      says "vs previous 10 days" → AC-2
- [ ] Press Daily → every card says "vs previous day", and the last card still
      reads "Platform active users" with a dash for its change → AC-2
- [ ] Press Daily, Weekly and Monthly with the network panel open → each sends
      its own `from` and `to`, and the figures and chart change → AC-3
- [ ] Press Custom, pick a range and reload → the same range is still on → AC-3
- [ ] Pick a Custom range longer than 2 years → the start moves up to 2 years
      before the end → AC-3
- [ ] Set the computer to a timezone behind Lagos, late in its evening, and
      press Daily → the day is the one in Lagos → AC-3
- [ ] Hover a bar → its dates and completed visits. In a month, Week 4 runs from
      the 22nd → AC-4
- [ ] Compare the mix and the adoption table with Figma `4604:119344` at 1440px
      → AC-5, AC-6
- [ ] Return `mockEmptyMetrics(window)` from the mock handler → zeros, and an
      empty state in each panel → AC-7
- [ ] Return `tenantMix: null` and `activePatients: null` → a dash for the
      patients, and "Mean utilization across active orgs" with no number → AC-7
- [ ] Press Export CSV on Weekly → the button shows progress, then a file named
      `operational-metrics-<from>-to-<to>.csv` for the same 7 days → AC-8
- [ ] Look over the page → no organisation is named → AC-9
- [ ] Wait 5 minutes with the network panel open → one new read, and "Updated"
      moves on → AC-10
- [ ] Hide the tab for over 5 minutes, then return → no reads while hidden, one
      on coming back → AC-10
- [ ] Make the mock answer 503 and come back to the tab → the figures stay, with
      a warning, the last updated time and Retry → AC-11
- [ ] Press another range while it still answers 503 → an error with Retry,
      which stays while you press Retry → AC-11
- [ ] Press another range on a slow mock (`NEXT_PUBLIC_MOCK_LATENCY_MS=3000`) →
      the loading state, never the figures of the range before → AC-12
- [ ] Make the mock answer 403 and come back to the tab → access refused, with
      no figures, no Export, and no more reads → AC-13
- [ ] At 1024px → the panels stack and the table scrolls inside its card, the
      page does not scroll sideways → AC-2

## Live API, with a Super Admin login

- [ ] Open the page with `monitoring` in `NEXT_PUBLIC_API_REAL` and try every
      range → real figures, and no error for 2 years → AC-2 to AC-7
- [ ] Turn the network off and come back to the tab → the warning → AC-11
- [ ] Export, and open the file → it is a CSV for the days on screen, and names
      no organisation → AC-8, AC-9

## Commands

- [ ] `npx vitest run features/metrics` → all pass → AC-1 to AC-8, AC-10 to
      AC-13

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 comparison and 1024px steps · AC-3 range
  and timezone steps · AC-4 hover step · AC-5 and AC-6 Figma step · AC-7 empty
  and missing steps · AC-8 export steps · AC-9 no names steps · AC-10 refresh
  steps · AC-11 503 and network steps · AC-12 slow step · AC-13 403 step
