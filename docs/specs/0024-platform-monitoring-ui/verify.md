# Verify: Platform Health on the live API · spec 0024 · updated 2027-01-02

_Steps derived from spec 0024 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The mock figures live in
`mocks/fixtures/monitoring.ts`; change them there to see another state._

## UI / manual, on the mock server

- [ ] Open Platform Monitoring in the sidebar → four cards, two charts, the
      database panel and the BLE panel, with no hourly change, no job queues and
      no Retry failed → AC-1, AC-2, AC-5, AC-6, AC-7
- [ ] Read the response time card → 346ms in red with "Above the 300ms limit",
      and the chart's line is red with "Critical" → AC-2, AC-3
- [ ] Read the Error rate panel → 2.0% and "Above threshold", and only the bars
      above the limit are red → AC-4
- [ ] Sign in at `/sign-in` as a Tenant Admin and open `/monitoring` → refused →
      AC-1
- [ ] Sign in as `access@careconnect.test` (reads only) → the figures, with no
      Configure Threshold → AC-10
- [ ] Hover the line and a bar → the time and its value → AC-11
- [ ] Keep one item in the mock `series` → one dot and one bar, each with one
      time label under it → AC-11
- [ ] Wait a minute with the network panel open → one new read, and "Updated"
      moves on → AC-12
- [ ] Hide the tab for 3 minutes, then return → no old figures at any moment →
      AC-12
- [ ] Press Configure Threshold, set the response time to 500 and save → the
      card and line stop being red at once → AC-3, AC-8
- [ ] Clear a limit, or enter 101% → an error under the field → AC-8
- [ ] Open the form, type, and wait for a refresh → what you typed stays → AC-14
- [ ] Turn the network off → "Health data unavailable" after one more try, with
      Configure Threshold grey; turn it on and press Retry now → the figures →
      AC-9
- [ ] Set `configured: false` and `thresholds: null` in the fixture → the set up
      message; save five limits → the figures → AC-8, AC-9
- [ ] At 1024px → the panels stack, the page does not scroll sideways, and it
      ends just below the last panel → AC-2

## Live API, with a Super Admin login

- [ ] Add `monitoring` to `NEXT_PUBLIC_API_REAL` and open the page → real
      figures, or the set up message → AC-1 to AC-6, AC-9, AC-12
- [ ] Note the five limits, change one and save → saved and judged at once; then
      put the old limit back → AC-8
- [ ] Open the form in two browsers, save in one and then the other → the second
      asks before it saves; put the old limits back → AC-13

## Commands

- [ ] `npx vitest run features/monitoring` → all pass → AC-1 to AC-15

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 to AC-6 figures steps · AC-7 first step ·
  AC-8 limits steps · AC-9 network and set up steps · AC-10 read only step ·
  AC-11 hover and single reading steps · AC-12 refresh steps · AC-13 two
  browsers step, and the tests for a lost answer · AC-14 typing step · AC-15 the
  tests only, since access must be removed while the page is open
