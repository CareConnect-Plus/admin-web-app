# 0013 · Compliance module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Compliance section contains, and how each of its screens behaves. The
scope plans Compliance reports (feature 30: 7 report types such as CQC and
NITDA, an optional patient or carer, progress, a 90 day warning, emailed links
with a 7 day expiry) and the Audit log viewer (feature 29), and the sidebar
today shows Compliance as a section holding only Audit log. The Figma Compliance
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:37360`) instead designs a Consent
Audit Log (list, empty state, NDPR Consent Record drawer) and NDPR Audit
Reporting (a report generator and a Report Generation Audit Log). No spec
settles which structure is right, the data each screen shows, or the rules
behind its actions (who can export or generate, what the Filters panel holds,
the date range limits). The compliance endpoints do not exist yet.

## Assumption built on

- The Figma Compliance section is the structure. The tenant sidebar's Compliance
  entry becomes an expanding group (like Clinical Management and Finance)
  listing Consent audit log (`/compliance/consent`) and NDPR audit report
  (`/compliance/ndpr`). Audit log (`/audit`, feature 29) leaves the sidebar; its
  route entry stays, as Intake and eMAR did in spec 0011.
- Every `/compliance/*` page needs `COMPLIANCE.read`. Export CSV on the consent
  log needs only `COMPLIANCE.read` (it exports what the admin can already see).
  The Generate NDPR Regulatory Report card sits inside
  `<Can permission="COMPLIANCE.write">`, since generating writes a new entry to
  the generation audit log. Hidden, never disabled.
- UI only. Every row and option comes from a typed stub module in
  `features/compliance/stubs/` with each value marked `// STUB:`. Export CSV
  downloads the stub rows through the finance CSV helper. Generating a report
  waits briefly, adds an entry to the page's local log, and confirms with a
  `notify` toast; no file is produced and nothing is persisted.
- The consent log is append only: no edit, delete or withdraw control exists
  anywhere on it. Each row is one consent event, Granted or Withdrawn. The
  drawer's "Consent status" shows Active for a granted event and Withdrawn for a
  withdrawn one, as the Figma drawer does.
- A row opens the NDPR Consent Record drawer through `?record=<id>` on the list
  URL, so a record can be linked and the browser Back button closes it.
- The "Withdrawals logged" card's "Click to isolate revoked consent events" is a
  real control: it switches the table to the Withdrawn tab.
- Filters panel (no Figma frame for it), all `ASSUMED:`: consent type (Care
  Consent, NDPR Data Sharing Consent, Device/Data Integration), method (Digital,
  In-person) and a timestamp date range. They combine with the All, Granted and
  Withdrawn tabs.
- Report generation rules, all `ASSUMED:`: at least one scope (Consent Events,
  Data Access Log by Role, Incident Log); exactly one format (CSV or PDF); a
  From and a To date, neither in the future, and To not before From. No maximum
  range and no 90 day warning (the Figma has none; feature 30 asks for one, so
  reconcile it).
- Layout, spacing and copy follow the Figma frames; type sizes, control sizes,
  colours, dates and the "never grey out a submit button" rule follow
  `docs/design.md`, as in specs 0010 to 0012. Generate Report stays enabled and
  validation explains what is missing. Timestamps use `formatDateTime`
  (`16 Dec 2026, 20:11`), not the Figma `2026-12-16 08:11 PM`, and picked dates
  show `20 Jun 2026`, not `06/20/2026`.
- Tones: Granted is success, Withdrawn danger (a revoked consent), patient care
  status Active success and Discharged neutral. Scope chips copy the Figma tints
  through tokens: Consent Events neutral, Data Access by Role info, Incident Log
  brand tint. Format badges copy the Figma: PDF danger, CSV warning (categories,
  not statuses, as with the pay band chips in 0012).
- The Figma consent table's first header reads "Patient/Status" but the column
  holds the patient's name and ID; the build labels it "Patient".
- The drawer is 640px wide, as in the Figma "Modal" frame, not the 768px default
  side sheet.
- The retention box reads "Active Caseload (+7 Yrs Post-Discharge)" while the
  patient is in care, and the date seven years after discharge once discharged.
  ASSUMED: the 7 year rule is the backend's to confirm.

## Code area

- `app/(admin)/compliance/**`
- `features/compliance/**`
- `features/shell/nav.ts` (the Compliance group)
- `features/permissions/routes.ts` (the `/compliance` entry)
- `components/form/checkbox-card-group-field.tsx` (new: the scope cards)
- `components/form/radio-card-field.tsx` (a `bordered` option for the format
  cards)
- `components/form/date-field.tsx` (a `labelHidden` option for From and To)
- `components/patterns/page/metric-card.tsx` (an optional action on the hint)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- AC-1: The sidebar shows Compliance as an expanding group with Consent audit
  log and NDPR audit report; both pages need `COMPLIANCE.read`.
- AC-2: Consent Audit Log renders its Figma frame: header with Export CSV, the
  three metric cards (total, granted, withdrawn), the All, Granted and Withdrawn
  tabs, the Filters panel, the table, its empty state ("No consent audit log
  yet") and pagination.
- AC-3: The withdrawals card's action switches the table to Withdrawn.
- AC-4: A row opens the NDPR Consent Record drawer with every Figma field, the
  verification proof and the retention policy; closing it clears `?record=`.
- AC-5: No control edits, deletes or withdraws a consent event.
- AC-6: Export CSV downloads the consent events.
- AC-7: NDPR Audit Reporting renders its Figma frames: the generator card (scope
  cards, format cards, From and To dates, Generate Report) and the Report
  Generation Audit Log with its empty state ("No report available") and
  pagination.
- AC-8: Generate Report validates scope, format and dates with field specific
  errors, then adds the report to the top of the log and confirms with a toast.
- AC-9: Admins without `COMPLIANCE.write` do not see the generator card.
- Scope features 29 and 30 are not covered by this. Reconcile them with this
  structure.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect compliance module` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
