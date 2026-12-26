# Verify: Compliance module UI · spec 0013 · updated 2026-12-26

_Steps derived from spec 0013 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. Sign in on a mock server with any
`@careconnect.test` email not in the stub table (Tenant Admin, every
permission), or `readonly@careconnect.test` for the read only steps._

## UI / manual

- [ ] Open the sidebar → Compliance expands to Consent audit log and NDPR audit
      report; `/compliance` redirects to `/compliance/consent` → AC-1
- [ ] Sign in as `clinical@careconnect.test` (no Compliance) → no Compliance
      group, and `/compliance/consent` is denied → AC-1
- [ ] Visit `/compliance/consent` → header with Export CSV, cards 11, 8 and 3
      with their Figma hints, All / Granted / Withdrawn tabs, Filters, a table
      of 10 rows and "Page 1 of 2" → AC-2
- [ ] Open Filters, tick Method "In-person", Apply → only in person events show;
      Clear brings them back → AC-2
- [ ] Filter to a date range with no events → the no results state shows, not
      the "No consent audit log yet" empty state → AC-2
- [ ] Click "Click to isolate revoked consent events" (or Tab to it, Enter) →
      the Withdrawn tab is selected and only 3 withdrawn rows show → AC-3
- [ ] Click the Musa Ibrahim row → the NDPR Consent Record drawer opens with
      `?record=cons-1281`, Withdrawn status, every field, the proof and the
      "Active Caseload (+7 Yrs Post-Discharge)" retention line → AC-4
- [ ] Open a Ngozi Nwosu event → patient care status Discharged and retention
      the date 7 years after her 30 Sep 2026 discharge (2033) → AC-4
- [ ] Close the drawer (X, Escape, outside click or browser Back) → `?record=`
      is gone and focus returns to the row → AC-4
- [ ] Look over the list and the drawer → no edit, delete or withdraw control
      anywhere → AC-5
- [ ] Click Export CSV → `consent-audit-log.csv` downloads with the 11 events →
      AC-6
- [ ] Visit `/compliance/ndpr` → the generator card and the Report Generation
      Audit Log with its 2 Figma rows (scope chips, PDF and CSV badges) → AC-7
- [ ] Press Generate Report with nothing filled → the button stays enabled;
      scope, format, start and end date errors show and focus moves to the first
      one → AC-8
- [ ] Open the To date picker → days after today cannot be picked; with a From
      date set, days before it cannot be picked → AC-8
- [ ] Tick a scope, pick PDF and two dates, Generate → spinner, then the report
      is first in the log with your email, the form resets and a "Report
      generated" toast shows → AC-8
- [ ] Sign in as `readonly@careconnect.test` → NDPR page shows only the log, no
      generator card; Export CSV still shows on the consent log → AC-9

## Commands

- [ ] `npx vitest run features/permissions/routes.test.ts features/shell/nav.test.ts`
      → passes, including the spec 0013 cases → AC-1
- [ ] `npx tsc --noEmit -p .` → no errors in `features/compliance` or
      `app/(admin)/compliance` → all

## Acceptance-criteria coverage

- AC-1 sidebar and route steps, plus the route and nav tests · AC-2 list, filter
  and no results steps · AC-3 withdrawals card step · AC-4 drawer steps · AC-5
  no edit control step · AC-6 Export CSV step · AC-7 NDPR page step · AC-8
  validation, date limit and generate steps · AC-9 read only step
