# 0014. Reports module for an organisation

**Date**: 2027-01-02 **Status**: In Progress

## Summary

An organisation's admins use Reports to see how patients rate their care, and
how visits, carers, patient outcomes and incidents are going. Both pages were
built first and now read the live API. This spec confirms that design, corrects
three things that could mislead people, and says what must be checked before
release. The biggest open risk is that the API docs do not name the fields of
five reports, so the names in use are educated guesses until someone checks them
with a real login.

## Requirements

**User stories**:

- As a care manager, I want to see which carers get low ratings and what
  patients said, so that I can act on it.
- As an operations manager, I want visit, carer, outcome and incident figures
  for a recent period, so that I can spot problems.
- As an admin, I want a report as a file, so that I can use it outside the
  portal.

**Acceptance criteria** (_to build_ marks what the current build does not do
yet):

- **AC-1**: The tenant sidebar shows Reports as a group with Satisfaction rating
  (`/reports/satisfaction`) and Operational & care (`/reports/operational`).
  `/reports` opens Satisfaction rating. All of them need
  `REPORTS_ANALYTICS.read`, on the tenant portal only.
- **AC-2** _(to build)_: Periods are rolling days that end today, and the labels
  say so. Satisfaction rating offers Last 7 days, Last 30 days (the default),
  Last 90 days and Custom. Operational & care offers Last 7 days, Last 30 days
  (the default) and Last 90 days.
- **AC-3** _(to build)_: A custom range covers at most 365 days, counting both
  ends, and never ends after today. Picking a longer one shows an error toast
  that names the limit, and the dates on screen stay. A link with a longer or
  broken range shows the last 14 days, with no message.
- **AC-4** _(to build: the rounding)_: Satisfaction rating shows the average
  rating with its change against the same number of days before, the rated
  visits with the unrated count, and the low rated visits. Low rated means 1 or
  2 stars. The averages and the change are rounded the same way, so the change
  always matches the averages shown. With nothing to compare, the change is a
  dash.
- **AC-5** _(to build: gaps and dots)_: The chart shows the average for every
  rated day of the range, each with a dot. A day without ratings is a gap in the
  line, never a 0 and never bridged. Every value is also available to screen
  readers.
- **AC-6**: Carer Rating Overview lists carers 5 to a page, with All ratings and
  Low rated views. A carer with no ratings reads "No ratings yet".
- **AC-7**: A carer with low rated visits has View visits, which lists those
  visits for the range with the patient, date, stars and feedback. Each one
  opens its visit. Only admins with `VISITS_OPERATIONS.read` see View visits.
- **AC-8** _(to build)_: Satisfaction rating has no Filter by select.
- **AC-9**: Operational & care offers Visit summary, Carer activity, Patient
  outcomes, Missed visits and Incident summary. Each shows its four figures and
  its table, 5 rows to a page.
- **AC-10**: A detail the server does not send shows a dash, never a 0. When no
  row on the page has a detail, or the figures lack one, a notice names it.
  Every admin sees the notice.
- **AC-11** _(to build: the file name and the wait)_: Export CSV downloads the
  server's file for the report and period on screen, named
  `<report>-<from>-to-<to>.csv`, such as
  `visit-summary-2026-12-04-to-2027-01-02.csv`. It waits until the rows have
  loaded. It shows progress, and a failure says so. With no rows, it says there
  is nothing to export and downloads nothing. Read access is enough.
- **AC-12** _(to build: the round trip)_: The range, view, report and period
  stay in the URL, so a refresh or a shared link opens the same thing. Changing
  any of them goes back to page 1, also when you change back to an earlier
  choice, and never shows one period's rows under another period's label.
- **AC-13** _(to build: removed access)_: Loading, empty, failed and access
  refused states show for each part on its own, so a failed chart does not hide
  the carers. When a refresh fails, the old figures stay with a warning that
  says when they were last updated. The exception is a refusal: if your access
  is removed while the page is open, the access refused state replaces that
  part, with no old patient details.
- **AC-14** _(to build)_: Before release, a tenant admin has checked all five
  operational reports on the live API, each with at least one row. Every figure
  and at least one full row of each report match the records, units and
  percentages included. Every page of rows has been looked through, and the
  status words read well. A missing detail notice is accepted only when the
  records confirm there is no value.

Out of scope: a search box, opening a record from a row of an operational
report, filtering by carer, the FRD compliance report types (scope feature 30)
and the other analytics dashboards (scope feature 31).

## Decision

**Chosen option**: Option 1: Confirm the build, and correct what misleads

Keep the two Figma pages on the real API. Relabel the periods, remove the select
that does nothing, limit the custom range, and hold the release until the five
operational reports are checked live.

Settled by the design, with the runner up in brackets:

- The URL keeps its values (`7d`, `30d`, `quarter`, `weekly`, `monthly`,
  `quarterly`). Only the labels change, so saved links still work. (New values.)
- A range that is too long is refused when picked, and not shortened. (Cutting
  it to 365 days, as Operational Metrics does, changes dates the admin chose.)
- The limit is checked in the ratings screen, not in the shared picker or
  `customWindow`, because Operational Metrics and the audit log use those too.
  (One limit for all.)
- Export stays blocked until the rows load, also when they fail, since the page
  cannot tell yet whether there is anything to export. Retry is beside it. (Let
  it through.)

**Exact wording** (new text): "Last 90 days", and the refusal "Choose 365 days
or fewer."

**Implementation skills**: `tanstack-query` and `msw`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing and the pages only read. The server owns
every record.

| Record                                  | Key fields                                                                                               | May be empty                                              |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `Satisfaction`                          | `summary`, `trend`                                                                                       | `summary`                                                 |
| `SatisfactionSummary`                   | `from`, `to`, `averageRating`, `previousAverage`, `ratedVisits`, `unratedVisits`, `lowRatedVisits`       | both averages                                             |
| `ReportTrendPoint`                      | `date`, `averageRating`, `ratedVisits`                                                                   | `date`, `averageRating`                                   |
| `CarerRating`                           | `carerId`, `carerName`, `staffTypeName`, `averageRating`, `ratedVisits`, `lowRatedVisits`                | all but the two counts                                    |
| `RatedVisit`                            | `visitId`, `visitRef`, `scheduledStart`, `patientName`, `carerName`, `rating`, `feedback`, `ratedAt`     | all but `rating`                                          |
| Operational summary and row (5 of each) | **Not in the API docs.** Every name is `ASSUMED:` and lives only in `features/reports/lib/careFields.ts` | every field, because the server may leave any of them out |

A carer has many rated visits. Each operational report has one summary and many
rows for a period.

**API surface** (under `/api/v1/admin/tenant/reports`, bearer token, group
`reports`). Every endpoint is a GET that takes `from` and `to` (days, both
included, both always sent) and is assumed to need `REPORTS_ANALYTICS.read`:

| Endpoint                 | Other inputs                                   | Output                | Key errors         |
| ------------------------ | ---------------------------------------------- | --------------------- | ------------------ |
| `/satisfaction`          | `carerId` (not used)                           | `Satisfaction`        | 400, 401, 403      |
| `/satisfaction/carers`   | `lowOnly`, `page`, `size`, `search` (not used) | page of `CarerRating` | 400, 401, 403      |
| `/satisfaction/visits`   | `carerId`, `lowOnly`, `page`, `size`           | page of `RatedVisit`  | 400, 401, 403      |
| `/care/{report}`         | `page`, `size`, `search` (not used)            | page of untyped rows  | 400, 401, 403, 404 |
| `/care/{report}/summary` | none                                           | untyped figures       | 400, 401, 403, 404 |
| `/care/{report}/export`  | none                                           | a CSV file (assumed)  | 400, 401, 403, 404 |

`{report}` is `visits`, `carers`, `outcomes`, `missed-visits` or `incidents`.
`page` counts from 0. The docs list only the 200 answers. The dev server
confirms 401 without a login, and the other errors are assumed.

**Value sourcing**:

| Page         | Value                              | Source                                                                                                                                              |
| ------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Both         | Today                              | The browser's clock, as a day in Lagos                                                                                                              |
| Both         | `from` and `to`                    | The period in the URL: 7, 30 or 90 days ending today, or the dates picked                                                                           |
| Satisfaction | Average, rated, unrated, low rated | `summary`                                                                                                                                           |
| Satisfaction | Change                             | `averageRating` less `previousAverage`, both rounded to 1 decimal first, so it matches what is shown                                                |
| Satisfaction | A day on the chart                 | `trend` by `date`. A day the API leaves out has no value                                                                                            |
| Satisfaction | Ratings behind a day               | `trend.ratedVisits`                                                                                                                                 |
| Satisfaction | Carer row                          | `/satisfaction/carers`, in the server's order                                                                                                       |
| Satisfaction | Low rated visits                   | `/satisfaction/visits` with `carerId` and `lowOnly`, in the server's order. The link uses `visitId`                                                 |
| Satisfaction | Whether View visits shows          | `carerId` is present and `lowRatedVisits` is over 0                                                                                                 |
| Satisfaction | A visit's date                     | `scheduledStart`, not `ratedAt`                                                                                                                     |
| Satisfaction | A visit's link                     | `visitId`. Without one, the visit is plain text                                                                                                     |
| Both         | Number of pages                    | `totalPages`                                                                                                                                        |
| Both         | "Last updated" in the warning      | When the oldest of the failed parts last loaded, by the browser's clock                                                                             |
| Operational  | Figures and rows                   | `ASSUMED:` names in `careFields.ts`                                                                                                                 |
| Operational  | A percentage                       | `ASSUMED:` 0 to 100, as Finance sends                                                                                                               |
| Operational  | Share of visits missed             | `missed` over `scheduled`, shown only when both were sent                                                                                           |
| Operational  | Status words                       | `ASSUMED:` lists in `reportViews.tsx`. An unknown one shows its own words in a neutral badge                                                        |
| Operational  | Missing details                    | The fields no row on this page sent, or the summary did not send. A value of the wrong kind counts as not sent                                      |
| Operational  | The file                           | Its contents from the server. Its name from the report's readable name (`file` in `reportViews.tsx`) and the `from` and `to` sent with that request |

**Key invariants**:

- No figure the server did not send is ever shown as 0.
- No patient detail stays on screen after the server refuses access.
- The figures, rows and file always belong to the period on screen.
- No request asks for more than 365 days.
- Field names that are guesses live in one file.
- Opening a report always reads again (`staleTime: 0`). There is no timer.

**Security model**: tenant portal only, and the server limits every answer to
the caller's organisation. `REPORTS_ANALYTICS.read` opens both pages and allows
Export. The reports hold patient names with health details (personal health data
under the NDPR, Nigeria's data protection regulation), so whoever gives a role
Reports & Analytics gives it that view. Patient feedback also needs
`VISITS_OPERATIONS.read`, which the app checks on screen only. Patient details
never go in the URL or the console: the developer message lists field names
only.

**Configuration required**: none. The export waits up to 2 minutes, in place of
the usual 30 seconds.

**Critical test scenarios**:

- Each period sends the right days and shows the right label, late in the
  evening abroad too, verifies **AC-2**
- A 365 day range is accepted. A 366 day one is refused when picked, and a link
  with one shows the last 14 days, verifies **AC-3**
- An average of 4.35 shows a change that matches it, verifies **AC-4**
- A day without ratings is a gap, and a range with one rated day shows a dot,
  verifies **AC-5**
- View visits lists the carer's visits, and an admin without Visits read has no
  button, verifies **AC-7**
- The server leaves out a figure: a dash and a notice, no 0, verifies **AC-10**
- Export sends the days on screen, waits for the rows, and does nothing for an
  empty report, verifies **AC-11**
- From page 2, change the view and change it back: page 1 both times, verifies
  **AC-12**
- Only the figures fail: the carer table stays, verifies **AC-13**
- Access is removed while a report is open: refused, with no patient details,
  verifies **AC-13**
- An admin without Reports read opens `/reports/operational`: refused, verifies
  **AC-1**

## Build plan

Tracer Bullet. Tasks 1 to 5 are built and tested on mock data, and are not
committed yet.

1. [x] Add the `reports` group, its API layer and mocks, and show the
       satisfaction figures and chart from them, satisfies **AC-1**, **AC-4**,
       **AC-5**
2. [x] Carer ratings with server paging and the Low rated view, satisfies
       **AC-6**, **AC-12**
3. [x] The View visits dialog, satisfies **AC-7**
4. [x] The five operational reports, with the missing detail notice, satisfies
       **AC-9**, **AC-10**, **AC-13**
5. [x] Download the server's file, and delete the stubs, satisfies **AC-11**
6. [x] Correct the built code: go back to page 1 on every change, round the
       average and its change with one function, draw gaps and dots on the
       chart, and hide old data when access is refused, satisfies **AC-4**,
       **AC-5**, **AC-12**, **AC-13**
7. [x] Relabel the periods on both pages, and remove the Filter by select with
       its `filter` URL value, satisfies **AC-2**, **AC-8**
8. [x] Limit the custom range to 365 days, satisfies **AC-3**
9. [x] Name the file after the days it covers, and block Export until the rows
       load, satisfies **AC-11**
10. [x] Rewrite `verify.md` in full, with at least one step for each criterion,
        satisfies **AC-1** to **AC-14**
11. [ ] Live API pass with a tenant login, as AC-14 describes. Correct
        `careFields.ts` and the status words, open each file, and note whether
        rows carry record ids, satisfies **AC-14**

## Consequences

**Positive**:

- A wrong guess about the API shows as a named gap, not as a wrong number.
- Correcting a field name is a change in one file.

**Negative / tradeoffs**:

- The release waits for a tenant login with real data in all five reports.
- A wrong percentage scale is not caught by the code. Only the live pass finds
  it.
- Anyone with Reports read can see and download patient health details, a
  finance manager included if their role has it.
- Reports and Finance count periods differently: rolling days here, "so far"
  there.
- The Custom limit differs from the 2 years in Operational Metrics and
  Compliance.

**Neutral**:

- The downloaded file can have other columns or labels than the screen.
- Periods depart from the Figma's words (Weekly, Monthly, Quarterly, Last
  quarter).

## Follow-up

Questions for the backend team. None stops the remaining build:

- [ ] Publish response types for `/care/{report}` and its summary, or share the
      handoff document the API docs mention
- [ ] Is every report view and export recorded in the audit log? These files
      hold patient health details
- [ ] Does the server itself refuse a caller without `REPORTS_ANALYTICS.read`,
      and which module guards `/satisfaction/visits`?
- [ ] Which timezone do `from` and `to` use, and what is the longest range?

For later:

- [ ] Open the record from an operational row, if the live pass shows that rows
      carry ids
- [ ] A search box on the tables. The API already supports it
- [ ] When feature 31 is designed, decide whether Carer activity and the ratings
      already cover its Carer Performance dashboard
