# 0020. Platform Audit Log

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins read at `/audit` every change made in the Super Admin portal: who
did what, when, and what the values were before and after. Nothing there can be
edited or deleted. The page is built on sample rows. This spec connects it to
the live API, adds a search box, and exports the server's own file. The log
opens on all time, and PDF export waits for the backend.

## Requirements

**User stories**:

- As a Super Admin, I want to find who changed something and what it was before,
  so that I can explain or undo it.
- As an auditor with read access, I want to take a copy of the matching events,
  so that I can keep evidence.

**Acceptance criteria** (the numbers are the ones the build already uses;
_changed_ and _new_ compare with that build):

- **AC-1**: A platform admin with `PLATFORM_MONITORING.read` sees Audit Logs and
  can open it. Nobody on the tenant portal can.
- **AC-2** _(changed)_: The log lists time, event type, actor, affected entity
  and IP address, newest first, six to a page. It opens on all time. An actor
  shows initials, and an entity shows its name, never a raw ID.
- **AC-3** _(changed)_: Event type, actor, entity type, date range and a search
  box combine. Changing any of them goes back to page 1, and Reset clears them
  all. The four filters survive a reload. The search text does not, because it
  can be a person's name, and names stay out of links.
- **AC-4**: View opens the record: UTC and Lagos time, actor and role, entity,
  IP address, session and browser, then each field before and after. A note
  shows when there is one. The open record survives a reload.
- **AC-5**: No control edits or deletes a record.
- **AC-6** _(changed)_: Export CSV downloads the server's file for the filters
  and search on screen, from every page. The button shows progress while it
  waits, and a failure says so and lets you try again.
- **AC-7**: An empty log shows "No audit events yet" with Reset and paging
  greyed out. Filters that match nothing offer to clear them.
- **AC-8** _(new)_: The Actors filter lists every platform admin who has joined,
  including suspended and deactivated ones. When your role may not read that
  list, or it cannot be read, the filter is hidden. A link that filters by
  someone not in the list keeps the filter and always shows the control, reading
  "Unknown actor", so that it can be cleared.
- **AC-9** _(new)_: The event and entity filters offer the values the API lists.
  If that list cannot be read, the log still works, and a filter already in the
  link still applies and shows its value in words.
- **AC-10** _(new)_: The log is read again when you open it or come back to the
  tab. It does not change by itself while you read.
- **AC-11** _(new)_: A log that cannot be read shows an error with Retry. So
  does a record, inside its drawer. A record that does not exist, or a broken
  link to one, says so. Being offline counts as a failed read.
- **AC-12** _(new)_: If your access is removed while the page is open, the
  access refused state replaces everything, with no old rows and no more tries.

Out of scope: PDF export, a required date range, and the tenants' consent audit
log (spec 0013).

## Decision

**Chosen option**: Option 1: Follow the Figma and the API, and add search

Keep the built page, filter and page on the server, open on all time, and
download `GET /admin/sys/audit-logs/export`. This settles two lines of scope
feature 29 differently: the date range is optional, and PDF waits for the
backend.

**Exact wording** (new text): the search box says "Search audit log", the actor
filter says "Unknown actor", and a missing record says "This audit record could
not be found".

**Implementation skills**: `tanstack-query` and `msw`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing. The server owns every record
(`features/audit/types.ts`).

| Record         | Key fields                                                                                                             | May be empty                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `AuditEvent`   | `id`, `reference`, `at`, `event`, `entity`, `entityId`, `entityName`, `actorId`, `actorName`, `actorRole`, `ipAddress` | all but the first four           |
| `AuditRecord`  | `event`, `sessionId`, `userAgent`, `note`, `changes`                                                                   | `sessionId`, `userAgent`, `note` |
| `AuditChange`  | `field`, `before`, `after`, `changed`                                                                                  | all but `changed`                |
| `AuditFilters` | `events`, `entities`, `actors` (each a list of texts)                                                                  | none                             |

One admin has many events. One event has one record, with many changes.

**API surface** (under `/api/v1/admin`, bearer token, platform portal):

| Endpoint                  | Method | Input                                                                    | Output         | Permission                           | Key errors    |
| ------------------------- | ------ | ------------------------------------------------------------------------ | -------------- | ------------------------------------ | ------------- |
| `/sys/audit-logs`         | GET    | `event`, `entity`, `search`, `actorId`, `from`, `to`, `page`, `size` (6) | page of events | `PLATFORM_MONITORING.read`           | 400, 401, 403 |
| `/sys/audit-logs/{id}`    | GET    | none                                                                     | `AuditRecord`  | `PLATFORM_MONITORING.read`           | 400, 403, 404 |
| `/sys/audit-logs/filters` | GET    | none                                                                     | `AuditFilters` | `PLATFORM_MONITORING.read`           | 401, 403      |
| `/sys/audit-logs/export`  | GET    | the list's inputs, without `page` and `size`                             | a file         | `PLATFORM_MONITORING.read` (assumed) | 400, 401, 403 |
| `/sys/admins/directory`   | GET    | `status=ALL`, `page`, `size`                                             | page of admins | `ACCESS_MANAGEMENT.read` (assumed)   | 401, 403      |

The contract lists only the 200 answers, so every error status is assumed. The
first four belong to the `monitoring` endpoint group that spec 0024 creates, and
the last to the existing `admins` group.

**Value sourcing**:

| Action | Value                           | Source                                                                                                                                                                                                                                                        |
| ------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open   | Rows, pages and order           | `GET /sys/audit-logs`, newest first as the contract says                                                                                                                                                                                                      |
| Open   | Time                            | `at`, shown in Lagos time                                                                                                                                                                                                                                     |
| Open   | Event and entity labels         | The codes in `event` and `entity`, turned into words. An unknown code still reads well                                                                                                                                                                        |
| Open   | The affected entity             | `entityName`, with `entityId` in brackets when it is a readable reference. A UUID is left out of the table. With no name, the entity type                                                                                                                     |
| Open   | Whether the log is empty        | No filter and no search is on, and `totalItems` is 0                                                                                                                                                                                                          |
| Filter | Event and entity choices        | `events` and `entities` from `GET /sys/audit-logs/filters`                                                                                                                                                                                                    |
| Filter | Actor choices                   | Every page of `GET /sys/admins/directory`, without invited admins. The `id` is sent as `actorId`. The name shown is `fullName`, else the email, else the admin ID, and two people with the same name also show their email. The filters' `actors` is not used |
| Filter | `from` and `to`                 | The chosen period, ending today in Lagos. Neither is sent for all time                                                                                                                                                                                        |
| Search | What it matches                 | The server decides                                                                                                                                                                                                                                            |
| Record | Every fact, the note and fields | `GET /sys/audit-logs/{id}`, with the ID from the link. A UUID entity ID shows here                                                                                                                                                                            |
| Export | The file's contents             | The server                                                                                                                                                                                                                                                    |
| Export | The file's name                 | `platform-audit-log.csv`, or `platform-audit-log-<from>-to-<to>.csv` with dates. ASSUMED: the contract does not say the file is a CSV                                                                                                                         |

ASSUMED: a row's `actorId` is the same ID as the admin's in the directory. The
live pass checks it.

**Key invariants**:

- The page only ever reads. It has no write call.
- Every read treats being offline as a failure (`networkMode: "always"`, as the
  live visit map does) and is never fresh (`staleTime: 0`), so opening the page
  or coming back always reads again.
- The directory is asked only with `ACCESS_MANAGEMENT.read`.
- Event and entity in the link are read as free text, and one the API does not
  list is added to the choices.
- A record read that answers 400 or 404 means the record could not be found.
- The export matches the filters and search on screen.
- Before and after values show as plain text, never as markup.
- Changing a filter never leaves you on a page that no longer exists.

**Security model**: platform portal only. `PLATFORM_MONITORING.read` opens the
log, the record and Export. The server checks again. Rows hold personal data
(names, IP addresses, browsers), and Nigerian data protection rules apply, so
they stay in memory only, never in browser storage, a log or a toast. Search
text stays out of the URL. Downloaded files leave the portal's control.

**Configuration required**: none beyond the `monitoring` group of spec 0024.
Wherever `monitoring` is real, `admins` must be real too, or the actor filter
sends made up IDs. The export waits up to 2 minutes, in place of the usual 30
seconds.

**Critical test scenarios**:

- Every filter and the search together send the right inputs, from page 1,
  verifies **AC-3**
- Reload with filters and an open record: both come back, and the search is
  empty, verifies **AC-3**, **AC-4**
- A deactivated admin can be chosen as an actor, verifies **AC-8**
- The directory answers 403: the filter is hidden and the log works, verifies
  **AC-8**
- The directory fails while the link names an actor: the control still shows and
  can be cleared, verifies **AC-8**
- The filter values fail while the link has an event: the log works and the
  event shows in words, verifies **AC-9**
- Access is removed while the page is open: refused, with no rows, verifies
  **AC-12**
- A record link that does not exist, and one that fails: each says so, verifies
  **AC-11**
- Export sends the filters on screen, verifies **AC-6**
- A before value that holds HTML shows as text, verifies **AC-4**
- A tenant admin opens `/audit`: refused, verifies **AC-1**

## Build plan

Tracer Bullet. Build spec 0024's first task before this, since it creates the
shared endpoint group.

1. Add the mock handlers and `features/audit/api/`, and show the list from the
   server with paging, loading, empty and error states, satisfies **AC-1**,
   **AC-2**, **AC-5**, **AC-7**, **AC-10**, **AC-11**, **AC-12**
2. Read the record by its ID in the drawer, with its own loading, error and not
   found states, satisfies **AC-4**, **AC-11**
3. Filter on the server with the API's event and entity values, the admin
   directory and the search box, satisfies **AC-3**, **AC-8**, **AC-9**
4. Download the server's file, then delete the stub file and the CSV columns,
   satisfies **AC-6**
5. Replace the steps in `verify.md` that describe the sample rows, satisfies
   **AC-1** to **AC-12**
6. Try every filter, a record and the export on the live API with a Super Admin
   login, and check that an actor from the directory finds their own events,
   satisfies **AC-1** to **AC-12**

## Consequences

**Positive**:

- Finding one change takes a search, not paging.
- People who have left can still be found as actors.

**Negative / tradeoffs**:

- There is no PDF until the backend makes one.
- A role without access to the admin directory cannot filter by actor.
- The search cannot be shared as a link.
- The file's contents are outside the app's control.

**Neutral**:

- The search box is not in the Figma, and follows `docs/design.md`.

## Follow-up

- [ ] The backend owes a PDF export (scope feature 29)

Questions for the backend team. None stops the build:

- [ ] Can the filter values give each actor's ID and name? The page would then
      not need the admin directory
- [ ] Is a row's `actorId` the admin's ID in the directory?
- [ ] Which fields does `search` match?
- [ ] What format is the export, and is there a limit on its rows?
- [ ] Which timezone do `from` and `to` use? The page sends days in Lagos
