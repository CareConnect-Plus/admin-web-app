# 0023. Operational Metrics

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins see at `/metrics` how much the whole platform is used: patients,
carers, visits, organisations and features, as totals that name no organisation.
The page is built on sample figures. This spec connects it to the live API, uses
the server's own export file, and says plainly what each figure is compared
with.

## Requirements

**User stories**:

- As a Super Admin, I want the platform's totals for a period I choose, so that
  I can report on growth.
- As a Super Admin, I want the figures as a file, so that I can use them outside
  the portal.

**Acceptance criteria** (the numbers are the ones the build already uses;
_changed_ and _new_ compare with that build):

- **AC-1**: A platform admin with `PLATFORM_MONITORING.read` sees Operational
  Metrics and can open it. Nobody on the tenant portal can.
- **AC-2** _(changed)_: Six headline figures show their value, change and
  supporting line. The change says what it is compared with: "vs previous 10
  days", or "vs previous day" for one day. With nothing to compare, the change
  is a dash. The last card reads "Platform active users" on every range. The
  other supporting lines stay as built.
- **AC-3**: Daily, Weekly, Monthly and Custom change every figure, and survive a
  reload. A custom range covers at most 2 years and never ends after today.
- **AC-4**: Visits Completed Trend plots completed visits for the range, and
  every bar's value is available on hover and to screen readers.
- **AC-5**: Tenant Growth & Mix shows active, newly added, suspended and
  deactivated organizations.
- **AC-6**: Feature Adoption Rates shows each feature's share for each plan.
- **AC-7** _(changed)_: With no data, each panel shows its own empty state. A
  figure of 0 reads 0, and one the API leaves out reads as a dash.
- **AC-8** _(changed)_: Export CSV downloads the server's file for the range on
  screen. The button shows progress while it waits, and a failure says so and
  lets you try again.
- **AC-9**: No organisation is named anywhere on the page.
- **AC-10** _(new)_: The figures are read again every 5 minutes while the tab is
  visible, and when you open the page or come back to the tab. The page shows
  when it was last updated.
- **AC-11** _(new)_: When a refresh fails, the figures stay, with a warning that
  says when they were last updated and a Retry. When the first read for a range
  fails, an error with Retry shows instead, and stays during each new try. Being
  offline counts as a failed read.
- **AC-12** _(new)_: While a newly chosen range loads, the page shows its
  loading state, never the figures of the range before.
- **AC-13** _(new)_: If your access is removed while the page is open, the
  access refused state replaces everything, with no old figures and no more
  tries.

Out of scope: a region filter, going from a figure to its records, and the
Executive Summary PDF of scope feature 31. The API has none of them.

## Decision

**Chosen option**: Option 1: Connect the page as built, and correct its words

Keep the built page. Read `GET /admin/sys/metrics` for the dates on screen, and
download `GET /admin/sys/metrics/export` for the same dates.

**Exact wording** (new or changed text): "vs previous N days", "vs previous
day", "Updated 14:05", and the card "Platform active users" with "App users who
last signed in during this period". The daily, weekly and monthly names (DAU,
WAU, MAU) go.

**Implementation skills**: `tanstack-query` and `msw`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing. The server owns every record
(`features/metrics/types.ts`).

| Record               | Key fields                                                                                                                                                               | May be empty             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------ |
| `OperationalMetrics` | `from`, `to`, six figures (`activePatients`, `activeCarers`, `visitsCompleted`, `newTenants`, `averageVisitsPerTenant`, `activeUsers`), `trend`, `tenantMix`, `adoption` | each figure, `tenantMix` |
| `Metric`             | `value`, `previous`, `changePercent`                                                                                                                                     | all                      |
| `VisitTrendPoint`    | `date`, `visits`                                                                                                                                                         | `date`                   |
| `TenantMix`          | `active`, `newlyAdded`, `suspended`, `deactivated`                                                                                                                       | none                     |
| `PlanAdoption`       | `planCode`, `tenants`, `emar`, `iot`, `lms`                                                                                                                              | `planCode`               |

One report covers one range of days. It has many trend points and one adoption
row for each plan.

**API surface** (under `/api/v1/admin`, bearer token, platform portal):

| Endpoint              | Method | Input                                 | Output               | Permission                           | Key errors    |
| --------------------- | ------ | ------------------------------------- | -------------------- | ------------------------------------ | ------------- |
| `/sys/metrics`        | GET    | `from`, `to` (days, both always sent) | `OperationalMetrics` | `PLATFORM_MONITORING.read`           | 400, 401, 403 |
| `/sys/metrics/export` | GET    | `from`, `to`                          | a file               | `PLATFORM_MONITORING.read` (assumed) | 400, 401, 403 |

The contract lists only the 200 answers, so every error status is assumed. Both
belong to the `monitoring` endpoint group that spec 0024 creates.

**Value sourcing**:

| Action | Value                                 | Source                                                                                                           |
| ------ | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Open   | Today                                 | The browser's clock, as a day in Lagos                                                                           |
| Open   | `from` and `to`                       | The range in the URL. Daily is today, Weekly the last 7 days, Monthly this month so far, Custom the dates picked |
| Open   | The six values                        | `value` of each figure                                                                                           |
| Open   | Change, five figures                  | `changePercent`                                                                                                  |
| Open   | Change, new tenants                   | `value` minus `previous`                                                                                         |
| Open   | Change, active users                  | Always a dash: the contract says it has no earlier value                                                         |
| Open   | N in "vs previous N days"             | The number of days from `from` to `to`, both included                                                            |
| Open   | Active organisations under an average | `tenantMix.active`, which is the count now, not in the period                                                    |
| Open   | The bars                              | `trend`, added up by day, week or month. A day the API leaves out counts as 0                                    |
| Open   | An adoption share                     | The feature's count over the plan's `tenants`                                                                    |
| Open   | Updated at                            | When the last successful read arrived, by the browser's clock, shown in Lagos time                               |
| Export | The file's contents                   | The server                                                                                                       |
| Export | The file's name                       | `operational-metrics-<from>-to-<to>.csv`. ASSUMED: the contract does not say the file is a CSV                   |

**Key invariants**:

- The figures on screen always belong to the range on screen.
- The export always uses the range on screen.
- The page never asks for more than 2 years.
- Every read treats being offline as a failure (`networkMode: "always"`, as the
  live visit map does) and is never fresh (`staleTime: 0`), so opening the page
  or coming back always reads again.

**Security model**: platform portal only. `PLATFORM_MONITORING.read` opens the
page and shows Export. The server checks again. The page and the file hold
totals across organisations. If the file turns out to name an organisation, that
breaks AC-9 and the backend needs to fix it.

**Configuration required**: none beyond the `monitoring` group of spec 0024. The
export waits up to 2 minutes, in place of the usual 30 seconds, because long
ranges take the server longer.

**Critical test scenarios**:

- Each range sends the right dates and shows the right comparison, verifies
  **AC-2**, **AC-3**
- Late in the evening abroad: "today" is still the day in Lagos, verifies
  **AC-3**
- A new range is slow: loading shows, not the old figures, verifies **AC-12**
- A refresh fails: the figures stay with a warning, verifies **AC-11**
- Export sends the dates on screen, and a failure says so, verifies **AC-8**
- Offline during a refresh: the same warning, verifies **AC-11**
- Access is removed while the page is open: refused, with no figures, verifies
  **AC-13**
- An empty platform: zeros, dashes for missing figures, and empty states,
  verifies **AC-7**
- A tenant admin opens `/metrics`: refused, verifies **AC-1**

## Build plan

Tracer Bullet. Build spec 0024's first task before this, since it creates the
shared endpoint group.

1. Add the mock handler and `features/metrics/api/`, and show the whole page
   from the live report with its loading and first error states, satisfies
   **AC-1**, **AC-3** to **AC-7**, **AC-9**, **AC-12**, **AC-13**
2. Change the comparison wording and the active users line, satisfies **AC-2**
3. Add the 5 minute refresh, the updated line and the warning on a failed
   refresh, satisfies **AC-10**, **AC-11**
4. Download the server's file, then delete `exportRows.ts` and the stub file,
   satisfies **AC-8**
5. Replace the steps in `verify.md` that describe the sample figures, satisfies
   **AC-1** to **AC-13**
6. Try every range and the export on the live API with a Super Admin login, and
   open the file to check its format and that no organisation is named,
   satisfies **AC-1** to **AC-13**

## Consequences

**Positive**:

- The comparison is always true, whatever the range.
- The export is made in one place, the server, like the finance exports.

**Negative / tradeoffs**:

- The file can have different labels or rounding than the screen.
- "vs previous 10 days" departs from the Figma's words.
- Active users is too low for past periods. The API keeps only each person's
  latest sign in, so someone who came back since is no longer counted.

**Neutral**:

- Early in the month, Monthly compares a few days with the few days before.

## Follow-up

Questions for the backend team. None stops the build:

- [ ] What format is the export, and which columns does it have?
- [ ] Which timezone do `from` and `to` use? The page sends days in Lagos
- [ ] Can active users be counted from a history of sign ins?
- [ ] Which error codes come back for a range that is too long?
