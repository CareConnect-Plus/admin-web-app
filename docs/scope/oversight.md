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

### 44. Compliance module · in-progress · from spec 0013

An organisation's own compliance pages: a log of every consent granted or
withdrawn, and NDPR reports to generate and download. The other report types
stay in 30. **Done when:** the consent log shows real figures and events,
filters by event, type, method and dates, searches, and exports what is
filtered; a record opens with the consent's status now and how long it is kept;
a report for up to 2 years downloads at once and again from the log; a lost
answer never sends a report twice by itself; a reader can see and download but
not generate; the consent type codes are confirmed by the backend; and it has
been tried on the live API.

- [x] Design it (spec): `/architect compliance module`
- Spec: [0013](../specs/0013-compliance-ui/index.md)
- [ ] Build it: `/develop compliance module`
    - [x] Consent log on the API: figures, list, filters, search and export
          (AC-1 to AC-4, AC-8, AC-15)
    - [x] The consent record drawer (AC-5 to AC-7)
    - [x] Report log with downloads (AC-9, AC-12)
    - [x] Generate a report, with the 2 year check and lost answers (AC-10,
          AC-11, AC-13, AC-14)
    - [ ] Consent codes confirmed, and a live API pass with a tenant login,
          needed before release (every AC)
- [ ] Verify it: `/check verify compliance module`
- [x] Test it: `/test compliance module`
- Code in `features/compliance/` and `app/(admin)/compliance/`.

## Slice 9: Support & configuration

### 32. Support tickets · in-progress

Two linked queues: an organisation's own support tickets (L2) and the ones it
escalates to the platform team (L3). **Done when:** each queue shows its
figures, filters by status and person, searches, and shows how close each
ticket's SLA deadline is; an organisation's ticket shows the conversation with
the requester and lets you reply; you can start, assign and resolve on both
sides, and escalate a confirmed bug or approved enhancement to L3; resolving
needs a note of at least 10 characters and is final; resolving an L3 ticket from
the organisation's side warns first; both portals have been tried on the live
API.

- [x] Design it (spec): `/architect support tickets`
- Spec: [0016](../specs/0016-support-tickets-ui/index.md), the organisation's
  tickets.
- Spec: [0027](../specs/0027-escalated-support-ui/index.md), the platform team's
  queue of escalated (L3) tickets.
- [ ] Build it: `/develop support tickets`
    - [x] Both queues and every action on the API, tried on the mock API only
          (0016 AC-1, AC-4 to AC-8, AC-10, AC-16; 0027 AC-1, AC-3 to AC-12)
    - [x] The conversation on the ticket: read, reply, older messages, 30 second
          check, refused and failed states (0016 AC-9, AC-11 to AC-14)
    - [x] The warning before resolving an L3 ticket (0016 AC-15)
    - [x] Search on both lists, and the agent filter (0016 AC-2, AC-3; 0027
          AC-2)
    - [ ] Live API pass with a tenant login and a Super Admin login, needed
          before release (every AC)
- [ ] Verify it: `/check verify support tickets`
- [x] Test it: `/test support tickets`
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
