# Oversight

Audit, compliance reports, analytics, support, and system configuration (FRD
F-AD-17 to F-AD-21). Back to [index](index.md).

## Slice 8: Compliance & analytics

### 29. Audit log viewer · in-progress

Super Admin's read only window into every recorded action. Reuses the table,
export (20), and change history (16) patterns. **Done when:** only Super Admin
can open it; it opens on all time, and event type, actor, entity, date range and
search combine; entries show newest first and open to who, role, what, and old
and new values; no edit or delete control exists; export downloads the server's
file for what is filtered, with progress; the empty state uses the Figma
wording; and it has been tried on the live API. PDF export waits for the backend
(spec 0020).

- [x] Design it (spec): `/architect audit log viewer`
- Spec: [0020](../specs/0020-audit-log-ui/index.md)
- [ ] Build it: `/develop audit log viewer`
    - [x] Audit log, record and empty state screens (UI only, stubbed rows)
    - [x] The log and the record on the API (AC-1, AC-2, AC-4, AC-5, AC-7, AC-10
          to AC-12)
    - [x] Filters, actors from the admin directory, and search (AC-3, AC-8,
          AC-9)
    - [x] Export the server's file (AC-6)
    - [ ] Live API pass with a Super Admin login, needed before release (every
          AC)
- [ ] Verify it: `/check verify audit log viewer`
- [x] Test it: `/test audit log viewer`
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
successful refresh. Platform Health differs on purpose: it refreshes every
minute and never shows old figures (spec 0024).

- [x] Design it (spec): Platform Health and Operational Metrics
- [ ] Design it (spec): the other dashboards, region filter, drill down and PDF,
      `/architect analytics dashboards`
- Spec: [0024](../specs/0024-platform-monitoring-ui/index.md), Platform Health.
- Spec: [0023](../specs/0023-operational-metrics-ui/index.md), Operational
  Metrics.
- [ ] Build it: `/develop analytics dashboards`
    - [x] Both screens and the thresholds form (UI only, stubbed figures)
    - [x] Platform Health on the API, with its page states and 1 minute refresh
          (0024 AC-1 to AC-6, AC-9, AC-11, AC-12, AC-15)
    - [x] Saving the thresholds safely (0024 AC-8, AC-10, AC-13, AC-14)
    - [x] Operational Metrics on the API, with its 5 minute refresh and the
          server's export (0023 AC-1 to AC-13)
    - [ ] Live API pass with a Super Admin login, needed before release (every
          AC)
    - [ ] The other dashboards, region filter, drill down and PDF export, once
          designed
- [ ] Verify it: `/check verify analytics dashboards`
- [ ] Test it: `/test analytics dashboards`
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

### 45. Reports module · in-progress · from spec 0014

An organisation's own reports: how patients rate their carers, and how visits,
carers, patient outcomes, missed visits and incidents are going. The FRD report
types stay in 30, and the other dashboards in 31. **Done when:** both pages show
real figures for the last 7, 30 or 90 days, and ratings also for a custom range
of up to 365 days; a carer's low rated visits open from the table; each of the
five operational reports exports the server's file; a detail the server does not
send is named and never shown as 0; patient details go away when access is
removed; and all five operational reports match the records on the live API.

- [x] Design it (spec): `/architect reports module`
- Spec: [0014](../specs/0014-reports-module-ui/index.md)
- [ ] Build it: `/develop reports module`
    - [x] Satisfaction rating on the API: figures, chart, carers and low rated
          visits (AC-1, AC-6, AC-7)
    - [x] The five operational reports on the API, with the missing detail
          notice (AC-9, AC-10)
    - [x] Corrections from the cross check: paging, rounding, chart gaps and
          removed access (AC-4, AC-5, AC-12, AC-13)
    - [x] Clear period labels, no Filter by, the 365 day limit, and the export's
          name and wait (AC-2, AC-3, AC-8, AC-11)
    - [ ] Live API pass with a tenant login and real data in all five
          operational reports, needed before release (AC-14)
- [ ] Verify it: `/check verify reports module`
- [x] Test it: `/test reports module`
- Code in `features/reports/` and `app/(admin)/reports/`.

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

The ten platform settings a Super Admin can change without a code release:
session timeouts, invite lifespans, the grace period, device and dashboard
timings, and support escalation. Regulatory settings are feature 48. **Done
when:** the page shows the saved values; a value out of its known range shows an
error on its field and does not save; every save first lists the old and new
values and asks; a colleague's change is never replaced without asking; a link
opens the Audit Log on these settings only; only platform admins with the right
can open or change it; and it has been tried on the live API.

- [x] Design it (spec): `/architect system configuration`
- Spec: [0019](../specs/0019-system-parameters-ui/index.md)
- [ ] Build it: `/develop system configuration`
    - [x] The page on the real endpoints, with ranges and safe saving, tried on
          the mock API only (AC-1 to AC-6, AC-9 to AC-13)
    - [x] The question before every save, with the changes, the warnings and a
          last check (AC-7 to AC-9)
    - [ ] Live API pass with a Super Admin login, needed before release (AC-15)
    - [ ] The link to the Audit Log, once the live pass shows its filter, needed
          before release (AC-14)
- [ ] Verify it: `/check verify system configuration`
- [ ] Test it: `/test system configuration`
- Code in `features/settings/` and `app/(admin)/settings/system-parameters/`.

### 47. Platform communications · in-progress · from spec 0026

Where Super Admins write to organisations: announcements sent now or later, and
the wording of the emails the platform sends by itself. An organisation's own
Communication pages are a separate thing (spec 0015). **Done when:** an
announcement can be drafted, scheduled, sent and cancelled; Send Now always asks
first and names who it reaches; a lost answer never leads to a second send
without a question; a sent announcement shows how many organisations and admins
it reached; email types with no template are named on the page; a save that
replaces or stops a live email asks first; the backend has confirmed which
template counts as the newest; and it has been tried on the live API.

- [x] Design it (spec): `/architect platform communications`
- Spec: [0026](../specs/0026-platform-communications-ui/index.md)
- [ ] Build it: `/develop platform communications`
    - [x] Announcements and templates on the API, tried on the mock API only
          (AC-1 to AC-3, AC-5, AC-9, AC-14 to AC-18)
    - [x] Safe sending: ask before Send Now, and look for a repeat after a lost
          answer (AC-6, AC-7)
    - [x] The live template: badge behind a switch, missing types notice, form
          notes and the replace question (AC-10 to AC-13)
    - [x] Reach figures, and the plan and tenant pickers (AC-4, AC-8)
    - [ ] Backend answers and a live API pass with a Super Admin login, needed
          before release (every AC)
- [ ] Verify it: `/check verify platform communications`
- [x] Test it: `/test platform communications`
- Code in `features/announcements/`, `features/notification-templates/`,
  `app/(admin)/announcements/` and `app/(admin)/notification-templates/`.

### 48. Regulatory & Compliance settings · in-progress · from spec 0019

The platform's defaults for data residency, consent withdrawal, how long records
are kept, and audit export formats. The screen is built on sample data, and the
real endpoints now exist. **Done when:** the values are read from and saved to
the API; an invalid value shows an error on its field and does not save; only
platform admins with the right can open or change it; and it has been tried on
the live API.

- [ ] Design it (spec): `/architect regulatory and compliance settings`
- Spec: [0018](../specs/0018-regulatory-compliance-settings-ui/index.md),
  assumed decision (spec 0018), owes ratification.
- [ ] Build it: `/develop regulatory and compliance settings`
    - [x] The screen (UI only, stubbed values)
    - [ ] The real endpoints
- [ ] Verify it: `/check verify regulatory and compliance settings`
- [ ] Test it: `/test regulatory and compliance settings`
- Code in `features/settings/` and
  `app/(admin)/settings/regulatory-compliance/`.

### 49. Training & LMS · in-progress · from spec 0030

Where an organisation builds training courses, publishes them to staff types,
and sees which carers are up to date. File uploads and restoring a course are
left out, because the API has neither. **Done when:** a course with ordered
videos, reading and an assessment can be drafted, published, edited and
archived; every publish asks first; an edit never drops anything or replaces a
colleague's change without asking; a lost answer never makes a second course by
itself; the matrix shows, filters, searches and exports the server's figures; a
carer can be reminded and a renewal started; a reader sees no actions; and it
has been tried on the live API.

- [x] Design it (spec): `/architect training and LMS`
- Spec: [0030](../specs/0030-training-lms-ui/index.md)
- [ ] Build it: `/develop training and LMS`
    - [x] Course list and course page on the API, with Publish and Archive
          (AC-1, AC-2, AC-7, AC-9, AC-10, AC-17)
    - [x] The course form: ordered materials, single answer questions, and safe
          create and edit (AC-3 to AC-8, AC-10, AC-11)
    - [x] The matrix on the API: figures, cards, filters, search and export
          (AC-12, AC-13, AC-17)
    - [x] The carer page, with reminders and renewals (AC-14 to AC-17)
    - [ ] Backend answers and a live API pass with a tenant login, needed before
          release (AC-18)
- [ ] Verify it: `/check verify training and LMS`
- [x] Test it: `/test training and LMS`
- Code in `features/training/` and `app/(admin)/training/`.
