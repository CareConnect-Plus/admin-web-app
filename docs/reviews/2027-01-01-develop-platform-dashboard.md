# Review, develop, 2027-01-01

**Reviewed by**: Claude Sonnet (author on Claude Opus) **Scope**: 18 files,
Super Admin dashboard connected to `GET /sys/dashboard` and
`GET /sys/dashboard/tenants`, uncommitted **Verdict**: Changes requested

## Summary

The change replaces the stub data on the Super Admin home page with two queries,
and adds a mock group that reads tenants from the mock store. It is clean,
follows the project patterns, and the 314 related tests pass. The main gap is
the tenant table: one failed background refresh removes rows that were already
on screen. Some smaller failure paths also behave differently from what the code
comments promise.

## Major

### 🟠 One failed background poll wipes the tenant table, `features/dashboard/components/platform/TenantOverviewPanel.tsx:231`

**Problem**: The table status comes from `toTableStatus`, which returns `error`
whenever the query has an error, even when it still holds good rows. This screen
polls every few minutes. If one silent poll fails, the rows are replaced by "We
could not load this list".

Confirmed by running a temporary test: rows loaded, the next polls answered 500,
then "Bright Care" was gone and the error panel showed.

**Why it matters**: A dashboard left open loses its data after one short network
or server problem. It stays that way until a later poll works. Pressing Retry
gives no sign of progress, because the status stays `error` while it fetches.
The figures above keep their old values in the same situation
(`PlatformDashboardScreen.tsx:77`), so the page is not consistent. **Suggested
fix**: Show the error panel only when there are no rows to show. Keep the
current rows when a refresh of the same page fails. Add a test for a failed
poll. `ActiveVisitsCard.tsx` has the same pattern with its 30 second poll, so a
shared fix in the table status may be worth it.

## Minor

### 🟡 A 403 from the tenants endpoint alone shows a retry panel, `features/dashboard/components/platform/TenantOverviewPanel.tsx:297`

**Problem**: Only a 403 from the overview call is treated as access denied
(`PlatformDashboardScreen.tsx:65`). If only `/dashboard/tenants` answers 403,
the table says "Something went wrong while loading. Check your connection" with
a Retry button. The cards stay. Confirmed by running. **Why it matters**: The
message is wrong and Retry can never work. Spec 0006 AC-10 asks for access
denied with no retry. The contract names no permission for either call, so the
risk of a split answer looks low. **Suggested fix**: Check `isAccessDenied` on
the tenants query and show `AccessDeniedState` in the panel. Also stop polling
after a refusal.

### 🟡 When the first load failed, each poll swaps the message for loading cards, `features/dashboard/components/platform/PlatformDashboardScreen.tsx:65`

**Problem**: React Query clears the error and goes back to `pending` when it
refetches a query that has no data. So on every poll, window focus or Retry, the
access denied panel or the error panel goes away while the request runs. The
loading layout shows, and `TenantOverviewPanel` mounts and calls the tenants
endpoint. In the error case the table is also a new instance, because the two
branches return different trees. Confirmed by running a temporary test with a
slow answer, for both 403 and 500: tenant calls went up during the poll and the
old table node was removed. **Why it matters**: A refused admin sees the tenant
section come back every few minutes, and may see tenant rows if that endpoint
answers. This goes against the comment "one refusal removes the figures and the
tenants". In the 500 case, focus and any open filter popover in the table are
lost. **Suggested fix**: Remember the failure while a refetch runs (for example
by checking `errorUpdateCount` or `failureReason` together with missing data),
and stop polling after a 403. Keep the table at the same place in the tree in
both layouts, as `DashboardScreen.tsx` does.

### 🟡 A row without `tenant` crashes the whole page, `features/dashboard/types.ts:95`

**Problem**: The contract does not list `tenant` as required on `OverviewRow`.
The type override states it is always there, and
`getRowId={row => row.tenant.id}` reads it directly. A row without it throws
`Cannot read properties of undefined (reading 'id')`. Confirmed by running.
**Why it matters**: The app loses the whole dashboard over one bad row. The
author already guarded the similar optional `tenants` object on the cards.
**Suggested fix**: Ask the backend whether `tenant` is always sent. If yes, note
it as `// ASSUMED:` beside the type. If not, type it as nullable and drop those
rows.

### 🟡 Failure paths are not tested, and one test cannot fail, `features/dashboard/components/platform/PlatformDashboardScreen.test.tsx:275`

**Problem**: "offers to clear the tab, not to provision" waits only for the
table to exist. The table exists during loading, so the check that "Provision
Tenant" is absent can pass before any data arrives. There are also no tests for
a failed poll or a 403 from the tenants call alone. **Why it matters**: The rule
that keeps the first use empty state off a filtered tab has no real guard.
**Suggested fix**: Wait for the "no results" content and its clear button before
checking that the link is absent. Add the two failure tests.

## Nits

- ⚪ `features/dashboard/components/DashboardScreen.test.tsx:327`, the request
  check runs before any request could be recorded, so it passes whatever the
  screen calls.
- ⚪ `lib/api/groups.ts:10`, the edited comment line is now longer than the
  lines around it.

## Strengths

- The 403 on the overview removes tenant data, including after data was already
  on screen.
- Careful handling of optional data: missing tenant counts show as unknown and
  not 0, alerts are sorted by days left, and null fields are left out.
- The plan filter, row links and Provision button follow the right permissions,
  matching Tenant Management.
- The query keys stay apart from the tenant portal dashboard, and `staleTime: 0`
  covers changes made on other screens.
- The mock handler reads the mock store, so tenant changes show on the
  dashboard.

## Test coverage

Good for the main paths: loading, each section, both empty states, permissions,
query parameters, page clamping, polling interval and expiry alert wording. Not
covered: a failed background refresh, a 403 from the tenants call alone, a
refetch after a failed first load, and a row without `tenant`. The related
Vitest files pass (23 files, 314 tests). Temporary probe tests were used to
confirm the findings and were removed afterwards.
