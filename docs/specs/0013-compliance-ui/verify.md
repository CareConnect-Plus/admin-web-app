# Verify: Compliance module · spec 0013 · updated 2027-01-02

_Steps derived from spec 0013 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in with any
`@careconnect.test` email not in the stub table (Tenant Admin, every
permission), or `readonly@careconnect.test` for the read only steps. Counts and
names below are the mock data._

## UI / manual

### Access

- [ ] Open the sidebar → Compliance expands to Consent audit log and NDPR audit
      report; `/compliance` opens `/compliance/consent` → AC-1
- [ ] Sign in as `clinical@careconnect.test` (no Compliance) → no Compliance
      group, and both pages send you back to the dashboard → AC-1

### Consent log

- [ ] Open `/compliance/consent` → figures 11, 6 and 3, ten rows, "Page 1 of 2",
      each row's status is Granted or Withdrawn → AC-2, AC-3
- [ ] Press the withdrawals card → the Withdrawn tab with 3 rows; the three
      figures do not change → AC-2
- [ ] Open Filters → Consent type and Method start on All; pick one of each and
      a date range, then search → one request carries all of them, the page goes
      back to 1, and the address has everything except the search → AC-4
- [ ] Search for "nobody" → no results, with an offer to clear; clearing also
      empties the search box → AC-3
- [ ] Filter to one day with an event just after midnight in Nigeria (23:30 UTC
      the day before) → the event shows on its Nigerian day → AC-4
- [ ] With a filter on, type a search and press Export CSV at once → the export
      request has the same filters and the search, and no page →
      `consent-audit-log.csv` downloads → AC-8
- [ ] Look over the list and drawer → no edit, delete or withdraw control → AC-7

### Consent record

- [ ] Open the Bola Akande event of 21 Jun 2026 → Event reads Granted, Consent
      status now reads Withdrawn, Reason reads "Not recorded" → AC-5, AC-15
- [ ] Look for a Source or proof → there is none → AC-5
- [ ] Read the retention line → "Kept for 7 years after discharge", no end date;
      with an API answer of 10 it reads 10 → AC-6
- [ ] Close the drawer → only `?record=` leaves the address, and focus is back
      on the row → AC-5
- [ ] Open a link to a record that is on page 2 → the drawer opens → AC-5
- [ ] Open `/compliance/consent?record=nope` → "This consent record could not be
      found", and the log still works → AC-15

### Reports

- [ ] Open `/compliance/ndpr` → the log with a Download button on each row, and
      the note that files are built from the current records → AC-9, AC-12
- [ ] Press Generate Report with nothing filled → errors beside scope, format
      and both dates, and no request → AC-10
- [ ] From 29 Feb 2024: To 28 Feb 2026 is accepted, 1 Mar 2026 says "Choose a
      period of 2 years or less" → AC-10
- [ ] Just after midnight in Nigeria, on a computer set to another time zone →
      today in Nigeria can be picked, tomorrow cannot → AC-10
- [ ] Generate a PDF → one POST, the button stays busy until
      `ndpr-report-<from>-to-<to>.pdf` downloads, the form empties, and the
      report is first in the log → AC-9, AC-11
- [ ] Make the download fail after a report is made → "Report generated, but the
      download failed", and no second POST → AC-11
- [ ] Lose the answer to Generate → one POST only, "We could not confirm the
      report was generated.", the log is read again, the form is kept → AC-13
- [ ] Sign in as `readonly@careconnect.test` → no Generate card; Download and
      Export CSV work → AC-12, AC-14

### Failures

- [ ] Make a refresh fail with rows on screen → they stay, with the time they
      were last updated and Try again → AC-15
- [ ] Answer 403 to a list → access denied in place of its rows → AC-15

### Live API, before release

- [ ] With a tenant login on a test organisation, try every read, the export,
      both downloads and Generate → every AC
- [ ] Filter by each consent type → it finds the events of that type. `CARE` and
      `NDPR_DATA_SHARING` are guesses until the backend confirms them → AC-4

## Commands

- [ ] `npx vitest run features/compliance` → passes → AC-2 to AC-15
- [ ] `npx vitest run features/permissions/routes.test.ts features/shell/nav.test.ts`
      → passes → AC-1
- [ ] `npx tsc --noEmit -p .` → no errors → all

## Acceptance-criteria coverage

- AC-1 Access · AC-2 to AC-4, AC-7 and AC-8 Consent log · AC-5 and AC-6 Consent
  record · AC-9 to AC-14 Reports · AC-15 Consent record and Failures
