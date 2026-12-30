# Oversight

Audit, compliance reports, analytics, support, and system configuration (FRD
F-AD-17 to F-AD-21). Back to [index](index.md).

## Slice 8: Compliance & analytics

### 29. Audit log viewer · in-progress

Super Admin's read only window into every recorded action. Reuses the table,
export (20), and change history (16) patterns. **Done when:** only Super Admin
can open it; a date range is required; action type, user, and entity filters
combine; entries show newest first and expand to who, role, what, and old and
new values; no edit or delete control exists; PDF and CSV export work, with
progress for large ranges; the empty state uses the FRD wording.

- [ ] Design it (spec): `/architect audit log viewer`
- Spec: [0020](../specs/0020-audit-log-ui/index.md), assumed decision (spec
  0020), built to the Figma model, owes ratification.
- [ ] Build it: `/develop audit log viewer`
    - [x] Audit log, record and empty state screens (UI only, stubbed rows)
    - [ ] Required date range, PDF export and export progress
    - [ ] The real endpoints
- Code in `features/audit/` and `app/(admin)/audit/`.

### 30. Compliance reports

Generate CQC, NITDA, and the other FRD report types for a date range. Builds
on 20. **Done when:** you pick one of the 7 report types, a date range, an
optional patient or carer, and a format; generating shows progress, with the 90
day warning for long ranges; a ready report downloads and notes that the link
was also emailed; a recent reports list shows each link's 7 day expiry; a
failure tells you to try again or contact support.

- [ ] `/develop compliance reports`

### 31. Analytics dashboards · in-progress

Operational, Financial, Carer Performance, Supervisor Performance, and Platform
Health dashboards, limited by role. The FRD lists no metrics for Carer
Performance, so confirm those with product. **Done when:** each dashboard shows
its FRD metrics; tabs are limited by role and a wrong role redirects to an
allowed one; date range (default last 30 days) and region filters update every
metric; data refreshes every 5 minutes and shows the last refresh time; charts
show details on hover and drill down to records on click; an Executive Summary
PDF exports from any dashboard; the data unavailable state shows the last
successful refresh.

- [ ] Design it (spec): `/architect analytics dashboards`
- Spec: [0023](../specs/0023-operational-metrics-ui/index.md), assumed decision
  (spec 0023), covers the cross tenant Operational Metrics page only, built to
  the Figma model, owes ratification.
- Spec: [0024](../specs/0024-platform-monitoring-ui/index.md), assumed decision
  (spec 0024), covers the Platform Health page only, built to the Figma model,
  owes ratification.
- [ ] Build it: `/develop analytics dashboards`
    - [x] Cross tenant Operational Metrics screen (UI only, stubbed figures)
    - [x] Platform Health screen and thresholds (UI only, stubbed figures)
    - [ ] The other dashboards, region filter, drill down and PDF export
    - [ ] The real endpoints, 5 minute refresh and last refresh time
- Code in `features/metrics/`, `features/monitoring/`, `app/(admin)/metrics/`
  and `app/(admin)/monitoring/`.

## Slice 9: Support & configuration

### 32. Support tickets · in-progress

The Support Agent's queue and conversation view for user tickets. **Done when:**
the queue sorts oldest first with status, account type, priority, and agent
filters; tickets with no response for 48 hours show amber; the detail shows the
conversation; you can set priority and assignee; sending a reply moves the
ticket to In Progress; closing needs 10 char resolution notes; reopened tickets
show a Reopened label.

- [ ] Design it (spec): `/architect support tickets`
- Spec: [0016](../specs/0016-support-tickets-ui/index.md), assumed decision
  (spec 0016), built to the Figma model, owes ratification.
- Spec: [0027](../specs/0027-escalated-support-ui/index.md), assumed decision,
  the platform team's queue of escalated (L3) tickets, owes ratification.
- [x] Build it: `/develop support tickets`
    - [x] Tenant support tickets (UI only, stubbed values)
    - [x] Platform escalated tickets, Super Admin only (UI only, stubbed values)
- Code in `features/support/`, `app/(admin)/support/`, `features/escalations/`
  and `app/(admin)/escalations/`.

### 33. System configuration · in-progress

Super Admin's single screen for every platform setting. Reuses the change
history pattern from 16. **Done when:** every FRD setting shows its current
value, last modified date, and admin; out of range values show a field specific
error and do not save; each change shows the FRD confirmation wording first;
each field has its own history; no other role can open it.

- [ ] Design it (spec): `/architect system configuration`
- Spec: [0019](../specs/0019-system-parameters-ui/index.md), assumed decision
  (spec 0019), built to the Figma model, owes ratification.
- [ ] Build it: `/develop system configuration`
    - [x] System Parameters screen (UI only, stubbed values)
    - [ ] Last modified details, confirmation wording and field history
    - [ ] Upper limits and the real endpoints
- Code in `features/settings/` and `app/(admin)/settings/system-parameters/`.
