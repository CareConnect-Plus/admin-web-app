# 0020 · Audit log UI

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

Who may open the audit log, what its filters offer, and how it exports. Scope
feature 29 (Audit log viewer) asks for a required date range, Super Admin only
access, and PDF and CSV export with progress. The Figma Audit Log section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:119949`) draws a platform log that opens
on "All time" and exports CSV only. No spec settles which is right.

## Assumption built on

- The Figma section is the model: the log, its empty state, and a record that
  slides in from the right. One page, `/audit`.
- Platform portal only, and it needs `PLATFORM_MONITORING.read`. The contract
  lists the endpoints under Platform Monitoring, and the Figma draws the page in
  the platform sidebar. Until now `/audit` was a tenant placeholder on
  `COMPLIANCE.read`; tenants keep the consent audit log (spec 0013).
- "Audit Logs" joins the platform sidebar after Platform Monitoring. The other
  sidebar entries the Figma draws are not part of this work.
- UI only: nothing calls the API. The contract snapshot already describes
  `/api/v1/admin/sys/audit-logs` (list, record, filter values, export), so the
  types in `features/audit/types.ts` come from it and the rows come from
  `features/audit/stubs/`, marked `// STUB:`.
- Filters: event type, actor, entity type and date range. They combine, live in
  the URL, and go back to page 1. The date range offers All time, the last 7, 30
  or 90 days, and Custom range, since the Figma shows only the closed control.
- Reset is greyed out only when the log is empty, as in the two frames.
- Export CSV downloads the rows that match the filters.
- Event codes are assumed to look like `TENANT_SUSPENDED`, shown in sentence
  case. An `entityId` is assumed to be a readable reference (`TEN-1011`).
- An actor without a photo shows initials (spec 0007), not the Figma's person
  icon. The contract sends no photo, so real rows will show initials.
- Layout and sizes follow the Figma. Colours, type weights and the 24 hour
  `28 Dec 2026, 16:42` dates follow `docs/design.md`, which wins over the frame.

## Code area

- `app/(admin)/audit/`, `features/audit/**`
- `features/shell/nav.ts`, `features/shell/icons.tsx`,
  `features/permissions/routes.ts`, `lib/format.ts` (`formatDateTimeUtc`)
- `features/reports/components/ReportBits.tsx` (`className` on `FilterSelect`)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `PLATFORM_MONITORING.read` sees Audit Logs and can
  open it. Nobody on the tenant portal can.
- AC-2: The log lists time, event type, actor, affected entity and IP address,
  newest first, six to a page.
- AC-3: The four filters combine; Reset clears them all.
- AC-4: View opens the record: UTC and Lagos time, actor and role, entity, IP
  address, session and browser, then each field before and after.
- AC-5: No control edits or deletes a record.
- AC-6: Export CSV downloads the matching rows.
- AC-7: An empty log shows "No audit events yet" with Reset and paging greyed
  out. Filters that match nothing offer to clear them.
- Scope feature 29's required date range, PDF export and export progress are not
  covered here.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect audit log viewer` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
