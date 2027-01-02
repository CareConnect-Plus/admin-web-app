# 0013. Compliance module for an organisation

**Date**: 2027-01-02 **Status**: In Progress

## Summary

An organisation's admins use Compliance to see every consent that was granted or
withdrawn, and to produce reports for the data protection regulator (NDPR is
Nigeria's data protection regulation). Both pages were built on made up data.
This spec confirms that design and connects the pages to the real API. Where the
Figma shows something the API does not send, the page follows the API.

## Requirements

**User stories**:

- As a compliance officer, I want to find any consent event and see who gave it,
  how and when, so that I can answer a question from a patient or the regulator.
- As a compliance officer, I want to generate a report for a period and get the
  file at once, so that I can send it on.
- As an admin who may only read, I want to see the logs and download the files
  without controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: The sidebar shows Compliance as a group with Consent audit log and
  NDPR audit report. Both pages need `COMPLIANCE.read`, on the tenant portal
  only.
- **AC-2** _(changed)_: The consent log shows three figures from the API: Total
  immutable events, Active grants and Withdrawals logged. They cover the whole
  log, whatever the filters. The withdrawals card switches the table to the
  Withdrawn tab.
- **AC-3** _(changed)_: The table shows ten events to a page, in the server's
  order, with the event (Granted or Withdrawn) as its status. With no events at
  all it says "No consent audit log yet". When the filters or the search match
  nothing, it offers to clear them, and that empties the search box too.
- **AC-4** _(changed)_: The tabs, a consent type, a method, a date range and the
  search combine, and each change goes back to the first page. Consent type and
  Method take one choice each and start on All. The tab, filters and page stay
  in the URL. The search text never does.
- **AC-5** _(changed)_: A row opens the NDPR Consent Record drawer through
  `?record=<id>`, and a link with that address opens it directly, even when the
  record is not on the current page. The drawer shows the event and the
  consent's status now as two fields, and the version, reason and who processed
  it. It has no Source and no verification proof. Closing it clears `?record=`
  and keeps everything else.
- **AC-6** _(changed)_: The drawer states how many years after discharge the
  record is kept, using the number the API sends, and shows no end date.
- **AC-7**: No control edits, deletes or withdraws a consent event.
- **AC-8** _(changed)_: Export CSV downloads every event that matches the tab,
  filters and search, from every page.
- **AC-9** _(changed)_: The report log shows every generated report, ten to a
  page, and goes back to a fresh first page after one is generated. With none it
  says "No report available".
- **AC-10** _(changed)_: Generate Report needs at least one scope, one format,
  and a From and a To date. Neither date is in the future, To is not before
  From, and the period is 2 years at most. Each problem shows beside its field
  and nothing is sent.
- **AC-11** _(new)_: A generated report downloads at once, and the form empties.
  If the report was made but the file did not arrive, the page says so and
  points to the log.
- **AC-12** _(new)_: Every row of the report log has a Download button, for
  anyone with `COMPLIANCE.read`. The log says that files are built from the
  current records.
- **AC-13** _(new)_: If no answer comes back after Generate, the page never
  sends it again by itself. It says the report could not be confirmed, shows the
  first page of the log again, and keeps what was chosen. Generate stays usable.
- **AC-14**: Without `COMPLIANCE.write` the Generate card does not show.
- **AC-15** _(new)_: Each part of a page shows its own loading and error state.
  An error offers Try again, a lost permission shows the access denied state,
  and a failed refresh keeps what was already on screen and says when it was
  last updated. An unknown record shows "This consent record could not be found"
  in the drawer, and the log stays usable. A value the API leaves out reads "Not
  recorded".

Out of scope: the other report types, emailed links, link expiry and the 90 day
warning (scope feature 30), the audit log (spec 0020), and withdrawing a consent
(spec 0031).

## Decision

**Chosen option**: Option 2: Keep the Figma structure and follow the API's data

Keep both pages as built. Connect them to the seven compliance endpoints, and
replace what the API does not send with what it does.

**Exact wording** (new or changed text):

| Where                         | Text                                                                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Second figure                 | "Active grants". It said "Active grants (Granted)", but an active grant is not the same as a Granted event                                             |
| Third figure                  | "Withdrawals logged"                                                                                                                                   |
| Second figure, hint           | None. It named three consent types, and two of them are not confirmed                                                                                  |
| Tabs, name for screen readers | "Consent event". It said "Consent status"                                                                                                              |
| Search box                    | "Search consent events"                                                                                                                                |
| Filters                       | "All consent types", "All methods"                                                                                                                     |
| Drawer fields                 | "Event", "Consent status now", "Version", "Reason", "Processed by"                                                                                     |
| Drawer, consent status        | "Active", "Withdrawn", "Pending review"                                                                                                                |
| Drawer, retention             | "Kept for 7 years after discharge", with the API's number. Below it: "Consent records are kept after discharge to meet medical record and NDPR rules." |
| Drawer, unknown record        | "This consent record could not be found."                                                                                                              |
| Period too long               | "Choose a period of 2 years or less"                                                                                                                   |
| Report log description        | "Every compliance report generated, and its scope". It said "every compliance report export", but downloads are not recorded                           |
| Report log note               | "Files are built from the current records, so a later download can differ from the first."                                                             |
| Generated                     | "Report generated" / "Check your downloads folder for the file."                                                                                       |
| Generated, file did not come  | "Report generated, but the download failed" / "Download it from the log below."                                                                        |
| No answer to Generate         | "We could not confirm the report was generated." / "Check the log below before trying again."                                                          |
| Row button                    | "Download", named for screen readers with the format, the period and the time it was generated, leaving out what is missing                            |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
project.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing. The server owns every record, and the
log is append only (events are added, never changed). Types come from the
contract, in `features/compliance/types.ts`.

| Record           | Key fields                                                                                                                                 | May be empty              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| `ConsentRow`     | `id`, `reference`, `at`, `event`, `status`, `patientId`, `patientName`, `patientCode`, `code`, `category`, `by`, `relationship`, `method`  | all but the first five    |
| `ConsentRecord`  | `event` (a `ConsentRow`), `retentionYearsAfterDischarge`, `version`, `reason`, `processedBy`, `careStatus` (`CARE_ACTIVE` or `DISCHARGED`) | the last four             |
| `ConsentSummary` | `totalEvents`, `activeGrants`, `withdrawals`                                                                                               | none                      |
| `ReportRun`      | `id`, `scopes`, `generatedAt`, `generatedByName`, `periodStart`, `periodEnd`, `format`                                                     | all but `id` and `scopes` |
| `ReportInput`    | `scopes` (`CONSENT_EVENTS`, `DATA_ACCESS_LOG`, `INCIDENT_LOG`), `from`, `to`, `format` (`CSV`, `PDF`)                                      | none                      |

The stub's `DATA_ACCESS` scope becomes the API's `DATA_ACCESS_LOG`.

**API surface** (all under `/api/v1/admin/tenant/compliance`, bearer token):

| Endpoint                 | Method | Input                                                             | Output               | Permission         | Key errors         |
| ------------------------ | ------ | ----------------------------------------------------------------- | -------------------- | ------------------ | ------------------ |
| `/consents`              | GET    | `event`, `code`, `method`, `search`, `from`, `to`, `page`, `size` | page of `ConsentRow` | `COMPLIANCE.read`  | 401, 403           |
| `/consents/summary`      | GET    | none                                                              | `ConsentSummary`     | `COMPLIANCE.read`  | 401, 403           |
| `/consents/{id}`         | GET    | none                                                              | `ConsentRecord`      | `COMPLIANCE.read`  | 400, 401, 403, 404 |
| `/consents/export`       | GET    | as `/consents`, without `page` and `size`                         | CSV file             | `COMPLIANCE.read`  | 401, 403           |
| `/reports`               | GET    | `page`, `size`                                                    | page of `ReportRun`  | `COMPLIANCE.read`  | 401, 403           |
| `/reports`               | POST   | `ReportInput`                                                     | `ReportRun` (201)    | `COMPLIANCE.write` | 400, 401, 403, 422 |
| `/reports/{id}/download` | GET    | none                                                              | CSV or PDF file      | `COMPLIANCE.read`  | 401, 403, 404      |

The contract states the permissions and the 2 year limit. It lists only the
success answers, so every error status is assumed. `page` counts from 0.

**How it behaves**:

- The consent log reuses `ClinicalList`, `useTableSearch` and `RefreshNotice`.
  They already keep the rows after a failed refresh, count the search as a
  filter, and keep its text out of the address bar. The report log follows the
  same rules with `DataTable` and `RefreshNotice`. `toTableStatus` alone would
  replace the rows with an error.
- A filter on All is left out of the request, not sent as `ALL`.
- Changing a page or filter keeps the old rows on screen while the new ones
  load. Nothing refreshes on a timer. Opening a page always asks again.
- Generate goes through `sendOnce` with its own `onLost` message. It counts as
  lost on no connection, a timeout, 502 and 504. The lost answer message, and
  the API's own message on a 400 or 422, show in one alert above the Generate
  button, which goes at the next try. Any other failure shows a toast.
- Generate stays busy until the file arrives or fails, so it cannot be pressed
  twice. The form empties once the report is made, whatever happens to the file.
- Generate, both downloads and the export wait up to 2 minutes, not the usual 30
  seconds, because building a file can be slow.
- A row's Download shows its own progress, and a failed one shows a toast.

**Value sourcing**:

| Action        | Value                                | Source                                                                                                                                                                                       |
| ------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the log  | Three figures                        | `totalEvents`, `activeGrants` and `withdrawals` from `/consents/summary`                                                                                                                     |
| Open the log  | Rows, pages, order                   | `/consents`, in the server's order                                                                                                                                                           |
| Table, drawer | Consent type                         | `category`, else the app's label for `code`, else `code` itself, else "Not recorded"                                                                                                         |
| Table         | Status                               | `event`                                                                                                                                                                                      |
| Table, drawer | Who and how                          | `by`, `relationship` and `method`. The drawer shows `by (relationship)`, without the brackets when there is no relationship                                                                  |
| Table, drawer | Patient and patient ID               | `patientName` and `patientCode`. Never `patientId`, which is an internal id                                                                                                                  |
| Table, drawer | Time                                 | `at`, shown with `formatDateTime`                                                                                                                                                            |
| Drawer        | Reference                            | `event.reference`                                                                                                                                                                            |
| Filter        | Consent type options                 | A fixed list in the app: `CARE` (Care Consent), `NDPR_DATA_SHARING` (NDPR Data Sharing Consent), `DEVICE_DATA_INTEGRATION` (Device/Data Integration). The first two are marked `// ASSUMED:` |
| Filter        | Method options                       | `DIGITAL` and `IN_PERSON`, from the contract                                                                                                                                                 |
| Filter        | Which day an event falls on          | The server. ASSUMED: Nigerian time, as the contract says for the dashboard                                                                                                                   |
| Search        | What it matches                      | The server                                                                                                                                                                                   |
| Drawer        | The record                           | `/consents/{id}`, with the id from `?record=`                                                                                                                                                |
| Drawer        | Event, consent status now            | `event.event` and `event.status`                                                                                                                                                             |
| Drawer        | Version, reason, processor           | `version`, `reason`, `processedBy`                                                                                                                                                           |
| Drawer        | Patient care status                  | `careStatus`: `CARE_ACTIVE` reads "Active", `DISCHARGED` reads "Discharged"                                                                                                                  |
| Drawer        | Years kept                           | `retentionYearsAfterDischarge`                                                                                                                                                               |
| Export        | File name                            | `consent-audit-log.csv`                                                                                                                                                                      |
| Generate      | Today, for the date checks           | The browser's clock, as a day in Nigerian time (`toIsoDate`)                                                                                                                                 |
| Generate      | The 2 year limit                     | To may be at most the same day 2 years after From (`addYears`). From 29 Feb 2024 allows To up to 28 Feb 2026                                                                                 |
| Generate      | Which file to download               | `id` in the 201 answer                                                                                                                                                                       |
| Report log    | Who and when                         | `generatedByName` and `generatedAt`                                                                                                                                                          |
| Report log    | A scope or format unknown to the app | The API's word made readable, in a neutral chip                                                                                                                                              |
| Download      | File name                            | `ndpr-report-<periodStart>-to-<periodEnd>`, or `ndpr-report` when a date is missing. It ends in `.pdf` or `.csv`, from `format`, else from the type of the file received                     |

**Key invariants**:

- The app never says a report was generated unless the API said so.
- Generate is sent once for each press.
- The event and the consent's status now are never shown as one thing.
- An export never silently ignores a filter that is on screen.

**Security model**: tenant portal only, under NDPR, because both logs and files
hold personal and health data. The server limits every record to the caller's
organisation and checks the permission again. Names and search text never go in
the browser's address bar, browser storage, a log or a toast. File names hold
dates only, never a person. The app keeps no copy of a downloaded file. The
report log is the backend's own record of who generated what.

**Accessibility**: each Download button has its own name. Progress and the
result are announced. Closing the drawer returns focus to its row. The single
choice filters are labelled groups.

**Configuration required**: none new. `NEXT_PUBLIC_API_REAL` gains a
`compliance` group for `/api/v1/admin/tenant/compliance`, with mock handlers
built on `tenantGroup`.

**Critical test scenarios**:

- Open the log, filter by type, method and dates, search and change tab: the
  request carries all of them, and the URL carries all but the search, verifies
  **AC-3**, **AC-4**
- Export with a filter and a search on: the same ones are sent, with no page,
  verifies **AC-8**
- A Granted event whose consent is now withdrawn: the table says Granted, and
  the drawer shows both, verifies **AC-3**, **AC-5**
- Open a link to a record on another page, then an unknown one, verifies
  **AC-5**, **AC-15**
- A retention of 10 years reads 10, not 7, verifies **AC-6**
- Generate: one request, the file downloads, the form empties and the log shows
  it first, verifies **AC-9**, **AC-11**
- Exactly 2 years is accepted and one day more is refused. From 29 Feb 2024, 28
  Feb 2026 is accepted and 1 Mar 2026 is refused, verifies **AC-10**
- A refresh fails with rows on screen: they stay, with the time they were last
  updated, verifies **AC-15**
- Generate works but the download fails: no second report is made, verifies
  **AC-11**
- Generate gets no answer: one request only, the form is kept and the log is
  read again, verifies **AC-13**
- Read only admin: no Generate card, and Download and Export work, verifies
  **AC-12**, **AC-14**
- An admin without `COMPLIANCE.read` is refused both pages, verifies **AC-1**

## Build plan

Tracer Bullet: one real list from the API to the page first, then one strand at
a time. Steps marked _(built)_ are done.

1. _(built)_ Both screens, the sidebar group and the route permission, on stub
   data, satisfies **AC-1**, **AC-7**, **AC-14**
2. _(built)_ Add the types, the `compliance` group, its mock handlers and the
   API and query files, then show the consent log's rows and pages from the API,
   satisfies **AC-3**, **AC-15**
3. _(built)_ Connect the figures, and the tabs, single choice filters and
   search, satisfies **AC-2**, **AC-4**
4. _(built)_ Connect the drawer with its new fields, satisfies **AC-5**,
   **AC-6**, **AC-7**, **AC-15**
5. _(built)_ Connect Export CSV, satisfies **AC-8**
6. _(built)_ Connect the report log, with Download on each row, satisfies
   **AC-9**, **AC-12**, **AC-15**
7. _(built)_ Connect Generate, with the 2 year check, the download and the lost
   answer, satisfies **AC-10**, **AC-11**, **AC-13**, **AC-14**
8. _(built)_ Delete `features/compliance/stubs/` once nothing uses it, and
   rewrite `verify.md` from these criteria, satisfies **AC-1** to **AC-15**
9. Try every read, both downloads, the export and Generate on the live API with
   a tenant login, on a test organisation, satisfies **AC-1** to **AC-15**

## Consequences

**Positive**:

- Compliance shows real records, and every field on screen comes from the API.
- Nothing in the build waits for a backend change.

**Negative / tradeoffs**:

- The drawer and the filters no longer match the Figma.
- Two consent type codes are a guess. A wrong one filters to no rows, which
  looks like "no events", so confirm them before release.
- Downloading the same report twice can give two different files, so the log is
  not proof of what was sent to the regulator. Keep the file you sent.
- A second try after a lost answer can add a duplicate line to the log.
- A search is lost on reload, and cannot be shared as a link.

**Neutral**:

- Scope feature 30 stays planned for the other report types.

## Follow-up

Questions for the backend team. Only the first should hold up release:

- [ ] What are all the consent `code` values? `CARE` and `NDPR_DATA_SHARING` are
      our guesses. An endpoint that lists them would be better
- [ ] Which fields does the consent search match?
- [ ] Does `activeGrants` count consents that are active now, or every Granted
      event?
- [ ] Is there a limit on how many rows the export returns?
- [ ] Could a generated report be stored, so that a later download is the same
      file?
- [ ] Which error statuses and codes do these endpoints return?
