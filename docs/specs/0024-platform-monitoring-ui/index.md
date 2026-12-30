# 0024 · Platform monitoring UI

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

Where each Platform Health figure comes from, what counts as past a limit, and
who may change the limits. The Figma Platform Monitoring section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:120823`) draws four page states and the
thresholds dialog, but not the rules behind them. Scope feature 31 (Analytics
dashboards) names a Platform Health dashboard and does not settle this page.

## Assumption built on

- The Figma section is the model. One page, `/monitoring`, titled "Platform
  Health", in place of the coming soon page.
- Super Admin only, as asked. The app gates pages by portal and permission, not
  by role name, so this is the platform portal plus `PLATFORM_MONITORING.read`.
  A custom platform role given that permission can open it too; no tenant admin
  ever can. Changing limits needs `configure`, and Retry failed needs `write`.
- UI only: nothing calls the API. The contract snapshot already describes
  `GET /api/v1/admin/sys/monitoring` and `PUT …/monitoring/thresholds`, so those
  types come from it. The figures come from `features/monitoring/stubs/`, marked
  `// STUB:`.
- The Figma shows figures the contract has no field for: every change "vs. last
  hour", the 95% response time, overall connection use, the read replica, query
  time and replication lag, BLE health, latency and failure reasons, the job
  queues, and a way to retry failed jobs. They are `HealthExtras` in
  `features/monitoring/types.ts`, marked `ASSUMED:`. The backend owes them.
- Limits judge the page. Error rate: above the maximum. BLE: sync rate under the
  minimum. A queue: more failed jobs than the maximum, each queue on its own.
  The response line turns red when the day's average, weighted by requests, is
  above the maximum. The database is Critical when the server calls a pool
  `BUSY`. The minimum uptime is saved but nothing on the page is drawn for it.
- An error rate bar covers the requests nearest its hour, not one instant.
- The error rate scale has even steps. The Figma's (0, 1.0, 1.5, 2.0) are
  uneven, which would make bar heights misleading.
- As drawn, a rise is green and a fall is amber, whatever the figure. A faster
  response time therefore shows amber.
- Two Figma figures contradict the rest of their frame. The healthy frame's 68%
  uptime is past its own 99.9% limit, so the stub uses 99.98%. The critical
  frame's 176 connections are split 64 and 32, so active is 144.
- Limits can be typed with or without their unit ("300ms" or "300"). All five
  are required.
- The page opens on the critical frame until the endpoint is wired.

## Code area

- `features/monitoring/` and `app/(admin)/monitoring/`
- `lib/format.ts` (`formatHour`)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `PLATFORM_MONITORING.read` can open Platform
  Monitoring. Nobody on the tenant portal can.
- AC-2: Four headline figures show their value and change since the last hour.
- AC-3: Response time over 24 hours is plotted against its limit, and the line
  is red when the day is past it.
- AC-4: Error rate shows its status, and bars past the limit are red.
- AC-5: Each database shows its connection use, and the panel its status.
- AC-6: BLE health shows totals and failure reasons. No device or tenant is
  named. A queue with more failed jobs than the limit is Critical.
- AC-7: Retry failed queues failed jobs again, and is blocked with a reason when
  there are none.
- AC-8: Configure Thresholds saves five valid limits, and the page is judged by
  them at once.
- AC-9: Before setup, and when the feed cannot be reached, the page shows its
  own state and never old figures.
- AC-10: Without `configure` or `write`, the matching control is not shown.
- AC-11: Every chart value can be read on hover and by screen readers.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect platform monitoring` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
