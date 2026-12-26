# Verify: Reports module UI · spec 0014 · updated 2026-12-26

_Steps derived from spec 0014 requirement seeds. `/check verify` runs these;
`/test` locks the durable ones. Sign in with any `@careconnect.test` admin that
has Reports (for example `readonly@careconnect.test`) in all mock mode._

## UI / manual

- [ ] Open the sidebar: Reports is an expanding group with Satisfaction rating
      and Operational & care, and Analytics is gone → sidebar group
- [ ] Visit `/reports` → lands on `/reports/satisfaction`, Satisfaction rating
      highlighted → sidebar group
- [ ] Satisfaction rating opens on Last 30 days: three figure cards, the trend
      chart with day numbers on the x axis, and the Carer Rating Overview with 5
      rows a page → Satisfaction frames
- [ ] Switch to Last 7 days, then Last quarter → every figure, the chart and the
      table change; the quarter axis shows "11 Oct" style labels → range changes
      everything
- [ ] Choose Custom → a date button appears holding the range on screen; pick
      two days → the URL gets `from` and `to` and the figures follow → custom
      range
- [ ] Pick a custom range more than 180 days ago → "No data available" in the
      chart and "No report available" in the table → empty states
- [ ] Esther Taiwo shows "No ratings yet (–)" and 0 Low rated → unrated carer
- [ ] Choose Low rated → only carers with at least one low rated visit, each
      with View visit → Low rated view
- [ ] As `finance@careconnect.test` (no Visits access), Low rated rows show no
      View visit link → View visit permission
- [ ] Operational & care opens on Visit summary, Monthly: four figures, the
      table with Completed, Late and Missed badges, 24 hour times → Visit
      summary frame
- [ ] Switch to Carer activity, Patient outcomes, Missed visits and Incident
      summary → each shows its own four figures, table title, columns and badges
      → five report types
- [ ] Missed visits on Monthly totals the same as the Missed visits card on
      Visit summary → reports agree
- [ ] Missed visits on Weekly → figures at 0 and "No report available" inside
      the Missed Visits Log card → empty state
- [ ] Export CSV on Visit summary → a `visit-summary-monthly-<date>.csv`
      downloads with the rows of the period → Export CSV
- [ ] Export CSV on an empty report → an info toast, no download → Export CSV
- [ ] Refresh any report page → the same range, view, report and period come
      back from the URL → URL state

## Commands

- [ ] `npx vitest run features/reports --exclude ".claude/**"` → all pass
- [ ] `npx tsc --noEmit -p .` → no errors outside `.next/`
- [ ] `yarn lint` → no errors

## Acceptance criteria coverage

- Sidebar group: steps 1 and 2 · Satisfaction frames and empty states: steps 3,
  6, 7 · Range changes: steps 4 and 5 · Low rated and View visit: steps 8 and 9
  · Five report types and empty state: steps 10 to 13 · Export CSV: steps 14 and
  15 · URL state: step 16
