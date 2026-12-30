# Verify: Operational metrics UI · spec 0023 · updated 2026-12-30

_Steps derived from spec 0023 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The figures are stubs._

## UI / manual

- [ ] Open the sidebar → "Operational Metrics" sits between Platform Monitoring
      and Audit Logs and opens `/metrics` → AC-1
- [ ] Sign in as `auditor@careconnect.test` (no Platform Monitoring) → no
      Operational Metrics item, and opening `/metrics` is refused → AC-1
- [ ] Sign in at `/sign-in` as a Tenant Admin → no Operational Metrics item, and
      opening `/metrics` is refused → AC-1
- [ ] Compare with Figma `4604:119344` at 1440px → six figures with their change
      and supporting line, the chart, the mix and the adoption table → AC-2,
      AC-4, AC-5, AC-6
- [ ] Press Daily, Weekly and Monthly → the figures, the wording ("vs last
      week") and the chart's dates all change → AC-3
- [ ] Press Custom and pick a range, then reload → the same range is still on →
      AC-3
- [ ] Pick a Custom range longer than 2 years → the start moves up to 2 years
      before the end → AC-3
- [ ] Hover a bar → its dates and completed visits. In a month, Week 4 runs from
      the 22nd → AC-4
- [ ] Open `/metrics?range=custom&from=2025-01-05&to=2026-12-30` → one bar a
      month, and no scale label is cut off → AC-4
- [ ] Pass `metrics={EMPTY_METRICS_STUB}` to `OperationalMetricsScreen` and
      compare with Figma `4604:119222` → zeros, and an empty state in each panel
      → AC-7
- [ ] Press Export CSV → a file with the 23 figures of the month → AC-8
- [ ] Look over the page and the file → no tenant is named → AC-9
- [ ] At 1024px → the panels stack and the table scrolls inside its card, the
      page does not scroll sideways → AC-2

## Commands

- [ ] `npx vitest run features/metrics features/permissions features/shell` →
      all pass → AC-1 to AC-8

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 Figma and 1024px steps · AC-3 range steps
  · AC-4 hover and long range steps · AC-5 and AC-6 Figma step · AC-7 empty step
  · AC-8 export step · AC-9 no names step
