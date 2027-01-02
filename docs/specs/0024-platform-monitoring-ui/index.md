# 0024. Platform Health

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins check at `/monitoring` whether the CareConnect API, its database
and the care devices are healthy, and set the limits that count as healthy. The
page is built on sample figures. This spec connects it to the live API and shows
only figures the API really sends. The parts of the Figma with no data behind
them are removed until the backend sends it. Specs 0023 (Operational Metrics)
and 0020 (Audit Logs) cover the other two screens of the same API group.

## Requirements

**User stories**:

- As a Super Admin, I want to see at a glance whether the platform is within its
  limits, so that I act before organisations notice a problem.
- As a Super Admin, I want to set those limits without undoing a colleague's
  change.
- As a platform admin who may only read, I want to follow the figures without
  controls I cannot use.

**Acceptance criteria** (the numbers are the ones the build already uses;
_changed_, _new_ and _removed_ compare with that build):

- **AC-1**: A platform admin with `PLATFORM_MONITORING.read` can open Platform
  Monitoring. Nobody on the tenant portal can.
- **AC-2** _(changed)_: Four headline cards show API success rate, average
  response time, BLE device sync rate and active admin sessions. No card shows a
  change "vs. last hour". A figure the API leaves out reads as a dash. Three
  cards are judged, and turn to danger text with a line that says why: success
  rate under its limit ("Below the 99.9% limit"), response time over it ("Above
  the 300ms limit") and BLE sync under it ("Below the 94% limit"). A figure
  equal to its limit is within it. Sessions are never judged.
- **AC-3** _(changed)_: Response time over the last 24 hours is plotted against
  its limit, under the average response time. The line is red, and the panel
  reads "Critical", when that average is above the limit. Otherwise it reads
  "Healthy". No 95% figure shows.
- **AC-4**: The error rate shows its status, and bars past the limit are red.
- **AC-5** _(changed)_: The database panel shows one connection pool: how full
  it is, its status, and its active, idle and waiting connections. No replica,
  query time or replication lag shows.
- **AC-6** _(changed)_: The BLE panel shows the sync rate and its status, with
  the number of devices, in sync and out of sync. No latency or failure reason
  shows, and no device or organisation is named.
- **AC-7** _(removed)_: Job queues and Retry failed. The API has neither.
- **AC-8** _(changed)_: Configure Threshold saves five valid limits, and the
  page is judged by them at once. Max Failed Jobs stays, with a hint that it is
  saved but not shown on this page yet.
- **AC-9** _(changed)_: Before any limits are saved, the page shows its set up
  state. When a read fails, after one automatic retry, the disconnected state
  replaces every figure at once. The page keeps trying every minute and comes
  back by itself, and Retry now tries at once. The disconnected state stays on
  screen during those tries. Being offline counts as a failed read.
- **AC-10** _(changed)_: Without `PLATFORM_MONITORING.configure`, Configure
  Threshold is not shown.
- **AC-11** _(changed)_: Every chart value can be read on hover and by screen
  readers. Soon after a restart, when there are few points, a point with no
  neighbour shows as a dot, and the time labels never repeat.
- **AC-12** _(new)_: The figures are read again every minute while the tab is
  visible, and when you come back to it. The page shows when it was last updated
  and since when the API has been measuring. Figures older than 2 minutes never
  show: the loading state does, until a new read answers.
- **AC-13** _(new)_: Before a save, the limits are read again. If someone else
  changed them since the form opened, you choose: save yours, load theirs, or
  cancel. If that read fails, nothing is saved. A lost answer is never sent
  again, and what you typed stays. If the server already holds exactly what you
  typed, it counts as saved and you are not asked.
- **AC-14** _(new)_: A refresh never changes what you are typing in the form.
  The form stays open when the page behind it loads or disconnects, and only the
  fresh read before the save decides whether it can be saved.
- **AC-15** _(new)_: If your access is removed while the page is open, the
  access refused state replaces everything, with no old figures and no more
  tries.

Out of scope: real uptime, alerts by email or push, a history of limit changes
on this page (the Audit Log has it), and everything under "The backend owes".

## Decision

**Chosen option**: Option 2: Show only what the API sends

Connect the built page to `GET /admin/sys/monitoring`, remove every part that
has no source, and rename the labels that would promise more than the number
means.

**Exact wording** (new or changed text):

| Where                 | Text                                                                                                                                                                             |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First card            | "API success rate"                                                                                                                                                               |
| Fourth card           | "Active admin sessions"                                                                                                                                                          |
| Limit in the form     | "Min API Success Rate (%)"                                                                                                                                                       |
| Max Failed Jobs, hint | "Saved, but job queues are not shown on this page yet."                                                                                                                          |
| Response panel        | "API response time", "Average across all requests since measuring began"                                                                                                         |
| Database panel        | "Database connection health", "How full the connection pool is"                                                                                                                  |
| BLE panel             | "BLE device sync", "Totals across field beacons and sync gateways"                                                                                                               |
| Set up state          | "Set the limits to start monitoring", "Platform health figures appear here once the limits are saved." Without `configure`, it adds "Ask an admin who can configure monitoring." |
| Form, description     | "Set the limits that platform health is judged by."                                                                                                                              |
| Form, error           | "Enter the minimum API success rate"                                                                                                                                             |
| Under the page title  | "Updated 14:05 · Measured since 2 Jan 2027, 09:10"                                                                                                                               |

**Implementation skills**: `tanstack-query` and `msw`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing. The server owns every record
(`features/monitoring/types.ts`). `HealthExtras`, `DatabaseNode` and `JobQueue`
are deleted.

| Record                 | Key fields                                                                                                                                                   | May be empty                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| `HealthReport`         | `configured`, `measuredSince`, `requests`, `averageResponseMs`, `errorRatePercent`, `successPercent`, `activeAdminSessions`, `breaches`, and the parts below | `measuredSince`, the three averages, `thresholds`, `bleSync`, `database` |
| `MonitoringThresholds` | `maxResponseMs`, `minUptimePercent`, `maxFailedJobs`, `maxErrorRatePercent`, `minBleSyncPercent`                                                             | none                                                                     |
| `BleSync`              | `devices`, `inSync`, `syncPercent`                                                                                                                           | `syncPercent`                                                            |
| `DatabasePool`         | `status` (HEALTHY or BUSY), `active`, `idle`, `max`, `waiting`                                                                                               | none                                                                     |
| `HealthPoint`          | `at`, `requests`, `averageResponseMs`, `errorRatePercent`                                                                                                    | both averages                                                            |

One report has at most one set of limits, one BLE total and one pool, and many
points (one per 5 minutes, 24 hours at most).

**Page states**, checked in this order:

1. Access refused: the last read answered 403.
2. Disconnected: the last finished read failed. It stays until one succeeds,
   also while a new try is running (React Query clears the error of a query that
   never had data, so the page has to remember it).
3. Loading: no read has finished yet, or the last good one is older than 2
   minutes. `useNow` gives the clock that checks this.
4. Set up needed: no limits are saved.
5. Figures.

**API surface** (under `/api/v1/admin`, bearer token, platform portal):

| Endpoint                     | Method | Input                          | Output                 | Permission                                | Key errors    |
| ---------------------------- | ------ | ------------------------------ | ---------------------- | ----------------------------------------- | ------------- |
| `/sys/monitoring`            | GET    | none                           | `HealthReport`         | `PLATFORM_MONITORING.read`                | 401, 403      |
| `/sys/monitoring/thresholds` | PUT    | all five limits, each required | `MonitoringThresholds` | `PLATFORM_MONITORING.configure` (assumed) | 400, 403, 422 |

The contract lists only the 200 answers, so every error status is assumed.

All three screens of API group 23 share one endpoint group, `monitoring`, in
`lib/api/groups.ts`. It owns `/api/v1/admin/sys/monitoring`,
`/api/v1/admin/sys/metrics` and `/api/v1/admin/sys/audit-logs`. Its mocks live
in `mocks/handlers/monitoring.ts`, and this spec creates it.

**Value sourcing**:

| Action | Value                             | Source                                                                                                                                            |
| ------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open   | API success rate                  | `successPercent`. Judged against `thresholds.minUptimePercent`                                                                                    |
| Open   | Average response time             | `averageResponseMs`, on the card and the panel. Judged against `maxResponseMs`, on both                                                           |
| Open   | BLE sync rate                     | `bleSync.syncPercent`, on the card and the panel. Judged against `minBleSyncPercent`, on both. No status when it is empty                         |
| Open   | Devices, in sync, out of sync     | `bleSync.devices`, `bleSync.inSync`, and the first minus the second                                                                               |
| Open   | Active admin sessions             | `activeAdminSessions`                                                                                                                             |
| Open   | Error rate                        | `errorRatePercent`. Judged against `maxErrorRatePercent`                                                                                          |
| Open   | The response line and error bars  | `series`. An error bar averages the points nearest its hour, weighted by `requests`                                                               |
| Open   | How full the pool is              | `active` plus `idle`, out of `max`                                                                                                                |
| Open   | The database status               | `database.status`. BUSY reads "Critical"                                                                                                          |
| Open   | Whether the page is set up        | `configured` is true and `thresholds` is there                                                                                                    |
| Open   | Updated at                        | When the last successful read arrived, by the browser's clock, shown in Lagos time                                                                |
| Open   | Measured since                    | `measuredSince`, in Lagos time. Left out when empty                                                                                               |
| Form   | The limits it starts from         | `thresholds` copied once when the form opens, or blank the first time. "Load theirs" replaces both this copy and what is typed                    |
| Save   | Whether someone else changed them | `thresholds` in a fresh read, compared with the ones the form opened with. Limits that appeared since a blank start count too                     |
| Save   | The limits shown afterwards       | The PUT's own answer, written into the cached report with `configured: true` after stopping any read still running, then a new read of the report |

`breaches` is not used: the contract does not list the names its `metric` can
have.

**Key invariants**:

- No number on the page is made up, worked out from a guess, or older than 2
  minutes.
- Colour is never the only sign that a limit is passed. A word always says it.
- A save is sent once at most, always after a fresh read, through `readFresh`,
  `useClash` and `sendOnce`.
- A limit the server refuses (400 or 422) shows its message in the form.
- Every read treats being offline as a failure (`networkMode: "always"`, as the
  live visit map does) and is never fresh (`staleTime: 0`), so opening the page
  or coming back always reads again.
- A health read gives up after 10 seconds, so a hanging API shows as
  disconnected in about 20 seconds. Its one retry must not wait for the tab to
  be visible.

**Security model**: platform portal only. `PLATFORM_MONITORING.read` opens the
page and `PLATFORM_MONITORING.configure` shows the form. A custom platform role
with those permissions gets in too. The server checks both again. The page holds
totals only, with no personal or health data. The backend writes limit changes
to the audit log.

**Configuration required**: no new variable. `NEXT_PUBLIC_API_REAL` takes the
new `monitoring` group.

**Critical test scenarios**:

- Healthy and past its limits reports: every panel shows the right figure and
  status, verifies **AC-2** to **AC-6**
- A report with no averages, no BLE total and no pool: dashes, no status and no
  crash, verifies **AC-2**, **AC-5**, **AC-6**
- A refresh fails twice: the disconnected state replaces the figures, then a
  good read brings them back, verifies **AC-9**
- Offline, or a first read that fails: disconnected, with no flash of loading on
  each new try, verifies **AC-9**
- Access is removed while the page is open: refused, with no figures, verifies
  **AC-15**
- One point, or a point between two gaps: it can be seen, verifies **AC-11**
- You come back to the tab after an hour: loading, never the old figures,
  verifies **AC-12**
- A refresh lands while you type in the form: nothing you typed changes,
  verifies **AC-14**
- A colleague saves new limits while your form is open: you are asked, verifies
  **AC-13**
- The save's answer is lost: nothing is sent again. Saving once more, when the
  first did land, counts as saved and does not ask, verifies **AC-13**
- The first limits ever are saved: the figures replace the set up state at once,
  verifies **AC-8**
- Without `configure` the button is not there, and a tenant admin is refused,
  verifies **AC-1**, **AC-10**

## Build plan

Tracer Bullet: one real read through every layer first, then the rest.

1. Add the `monitoring` endpoint group, its mock handlers and fixtures for this
   endpoint, and `features/monitoring/api/`, then show the four cards from the
   live report with every page state, satisfies **AC-1**, **AC-2**, **AC-9**,
   **AC-15**
2. Move the charts, database and BLE panels to the real report, with the new
   wording, satisfies **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-11**
3. Delete the job queues panel, Retry failed, `HealthExtras`, the stub file and
   everything only they used, satisfies **AC-2**, **AC-5**, **AC-6**
4. Add the one minute refresh, the updated and measured since line, and the 2
   minute rule, satisfies **AC-12**
5. Save the limits through the API, with the fresh read, the question and the
   lost answer rule, satisfies **AC-8**, **AC-10**, **AC-13**, **AC-14**
6. Replace the steps in `verify.md`, which describe the sample figures,
   satisfies **AC-1** to **AC-15**
7. Try the read and a save on the live API with a Super Admin login, and put the
   old limits back, satisfies **AC-1** to **AC-15**

## Consequences

**Positive**:

- Every number on the page is real, and its label says what it is.
- Two admins cannot silently undo each other's limits.

**Negative / tradeoffs**:

- The page is emptier than the Figma: no job queues, no replica, no failure
  reasons and no hourly change.
- If the API is fully down, the page can only say that it is disconnected. The
  success rate will not show how long it was down.
- Figures start again when the service restarts, because it measures only since
  its last start.
- One dropped connection empties the page for up to a minute.
- Between the fresh read and the save, a colleague's change can still be lost.
  Only a version check on the server closes that gap.

**Neutral**:

- The removed panels stay in git history for when the backend sends their data.

## Follow-up

**The backend owes** (each brings back a part of the Figma):

- [ ] Real uptime, measured from outside the service
- [ ] The change since an hour ago for the four headline figures
- [ ] The time within which 95% of requests are answered
- [ ] The read replica, the average query time and the replication lag
- [ ] BLE latency and failure reasons with their counts
- [ ] The job queues with pending, processing, completed and failed, and a way
      to retry failed jobs

**Questions for the backend team**. None stops the build:

- [ ] Which names can `breaches[].metric` have? The page could then trust the
      server's verdict
- [ ] Is `minUptimePercent` compared with `successPercent`, and does
      `maxFailedJobs` do anything yet?
- [ ] Does saving limits need `PLATFORM_MONITORING.configure`, and which error
      codes come back?
- [ ] Can the limits carry a version, so that a clash is refused by the server?
