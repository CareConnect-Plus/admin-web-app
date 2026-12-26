# 0011 · Clinical management module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Clinical Management section contains, and how each of its screens
behaves. The scope (features 18 to 24) plans an incident map, visit record,
incident log, eMAR audit, carer matching, and safe ranges with device status,
and the sidebar today lists Intake and eMAR under Clinical Management with
Incidents and Devices under Visits & Operations. The Figma Clinical Management
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:54050`) instead designs five sub
pages: Incident logs, EWS/NEWS2, eMAR/Medication, Biometrics and Clinical
review. No spec settles which structure is right, the data each screen shows, or
the rules behind its actions (who can sign off an incident, acknowledge a drug
interaction, link or unlink a device, schedule or complete a review). The
clinical endpoints do not exist yet.

## Assumption built on

- The Figma Clinical Management section is the structure. The tenant sidebar's
  Clinical Management entry becomes an expanding group (like Finance and
  Settings, as in the Figma sidebar `4458:135135`) listing the five Figma sub
  pages in Figma's order under `/clinical/*`: `/clinical/incidents`,
  `/clinical/ews`, `/clinical/emar`, `/clinical/biometrics`,
  `/clinical/reviews`. `/clinical` opens the first one. The existing `/intake`
  and `/emar` routes stay reachable by URL but leave the sidebar.
- Every `/clinical/*` page needs `CLINICAL_MANAGEMENT.read`. Write controls
  (sign off an incident, record a missed dose follow up, acknowledge an
  interaction, link, unlink, save a device threshold, schedule a review, save a
  review note or schedule settings) sit inside
  `<Can permission="CLINICAL_MANAGEMENT.write">`. Hidden, never disabled.
- UI only. Every figure, row and option comes from a typed stub module in
  `features/clinical/stubs/` with each value marked `// STUB:`. Actions confirm
  with a `notify` toast and change only the page's local copy; nothing is
  persisted.
- Layout, spacing and copy follow the Figma frames; type sizes, control sizes,
  colours, dates and the "never grey out a submit button" rule follow
  `docs/design.md`, as in specs 0007, 0008 and 0010. Where Figma greys out a
  submit button, the button stays enabled and validation explains what is
  missing.
- The list cards and tables reuse the Finance list shell (`FinanceTable`,
  `StatusBadge`, `AuditList`) rather than a second copy.
- Business rules read off the Figma frames, all `ASSUMED:` until the backend
  confirms them: an incident sign off needs a review note (at least 20
  characters); an unresolved incident older than 48 hours counts toward the list
  warning; a drug interaction acknowledgement needs a review note (at least 20
  characters); a missed dose follow up needs a note (at least 10 characters);
  the device ID must match the chosen device type's prefix (else "This ID
  belongs to an unsupported device"); the inactivity threshold is 1 to 168
  hours; the overdue alert threshold is 1 to 30 days; a review completion note
  needs at least 20 characters when "Mark as complete" is ticked.

## Code area

- `app/(admin)/clinical/**`
- `features/clinical/**`
- `features/shell/nav.ts` (the Clinical Management group)
- `features/permissions/routes.ts` (the `/clinical` entry)
- `public/stub/incidents/` (the stub attachment photo)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- Each of the five sub pages renders its Figma list frame: page header, warning
  banner where Figma shows one, summary cards, status tabs, the table or card
  grid, its empty state and pagination.
- Incident detail renders its three states (open, under review, resolved) and
  signs off with the Figma success toast.
- EWS/NEWS2 detail shows the latest score, the score trend, the history and the
  score components.
- eMAR detail renders its four states (administered, missed with and without a
  follow up, blocked with and without an acknowledgement, pending).
- Biometrics shows the no patient state, a patient's linked devices, the Link
  device modal with its validation, and a device detail with unlink confirmation
  and the inactivity threshold.
- Clinical review shows the schedule cards, the Schedule Review modal, and a
  review detail in its four states (upcoming, due soon, overdue, completed).
- Scope features 18 to 24 are not covered by this. Reconcile them with this
  structure.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect clinical management module` to deliberate and ratify it. Until then
it stays flagged as an owed decision; it does not block marking the feature
`done`.
