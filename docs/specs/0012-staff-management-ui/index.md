# 0012 · Staff management module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Staff Management section contains, and how each of its screens behaves.
The scope plans a User directory (feature 9), User profile and account actions
(10), Admin accounts (13) and Supervisor assignment (14) under People & Care,
and the sidebar today has no Staff Management entry. The Figma Staff Management
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:39547`) instead designs a Staff
list, a staff profile with four tabs (Overview, Competencies, Certificates,
Wallets & Payouts), Add and Edit staff, Suspend and Deactivate, invitation
actions, bank details and payout configuration, and a Staff Types list, detail,
create and edit. No spec settles which structure is right, the data each screen
shows, or the rules behind its actions (who can add, suspend or deactivate
staff, which roles need a staff type and supervisor, what a staff type
controls). The staff endpoints do not exist yet.

## Assumption built on

- The Figma Staff Management section is the structure. The tenant sidebar gains
  a Staff Management group (an expanding group like Finance and Settings, with
  the Figma "icon / users"), placed after Reports, listing Staff (`/staff`) and
  Staff types (`/staff/types`). Staff detail is `/staff/[id]` with its tab in
  `?tab=` (`overview`, `competencies`, `certificates`, `wallet`). Staff type
  detail is `/staff/types/[id]`.
- Every `/staff/*` page needs `CARE_STAFF.read`. Staff write controls (Add
  Staff, Edit, Suspend, Deactivate, Resend and Cancel invitation, bank details
  and payout configuration) sit inside `<Can permission="CARE_STAFF.write">`.
  Staff type controls (Add Staff Type, Edit, Archive) sit inside
  `<Can permission="CARE_STAFF.configure">`, since a staff type changes how the
  module works (its linked pay bands and required competencies). Hidden, never
  disabled.
- UI only. Every figure, row and option comes from a typed stub module in
  `features/staff/stubs/` with each value marked `// STUB:`. Actions confirm
  with a `notify` toast and change only the page's local copy; nothing is
  persisted. Staff types keep their own Band A to D (₦1,500 to ₦3,000 an hour,
  from the Create Staff Type frame), separate from the Finance pay band stubs
  until one pay band endpoint serves both.
- Layout, spacing and copy follow the Figma frames; type sizes, control sizes,
  colours, dates and the "never grey out a submit button" rule follow
  `docs/design.md`, as in specs 0010 and 0011. Where Figma greys out a submit
  button, the button stays enabled and validation explains what is missing.
- Status tones follow the design.md tone meanings, not the Figma swatches:
  Active is success, Pending Verification warning, Invited info, Suspended
  danger (design.md lists suspended as danger; Figma draws it grey) and
  Deactivated neutral (an inactive account; Figma draws it red). The pay band
  chips use token tints (A success, B warning, C neutral, D info) because the
  Figma blue has no token and fails AA contrast on its tint.
- The Edit staff frames reuse the Add Staff title and button in Figma; the build
  titles the dialog "Edit staff" with "Save Changes".
- Role rules read off the Add Staff frames, all `ASSUMED:` until the backend
  confirms them: the roles are Tenant admin, Operations manager, Finance
  manager, Clinical manager, Support agent, Supervisor and Carer. Supervisor and
  Carer also need a staff type, a pay band and an employment start date; Carer
  also needs an assigned supervisor. Only Supervisor and Carer show in the list
  tabs; the list lists everyone.
- Other business rules, all `ASSUMED:`: a new staff member starts as Invited
  until they accept, then Pending Verification until their NIN and BVN are
  checked; Resend and Cancel invitation show only while Invited; Suspend and
  Deactivate show for every other state except Deactivated; a suspended staff
  member can be reinstated from the same menu. Suspend and Deactivate need a
  reason, an effective date and optional details (at most 500 characters). The
  account number is 10 digits and the account name resolves after it (a stubbed
  lookup). An archived staff type keeps its existing assignments but is not
  offered for new staff.

## Code area

- `app/(admin)/staff/**`
- `features/staff/**`
- `features/shell/nav.ts` and `features/shell/icons.tsx` (the Staff Management
  group and its icon)
- `features/permissions/routes.ts` (the `/staff` entry)
- `components/ui/tabs.tsx` (a `pill` variant for the profile tabs)
- `public/stub/staff/` (stub avatars) and `public/icons/file-page.svg` (the
  Figma file type icon)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- The Staff list renders its Figma frame: header with Add Staff, the three
  metric cards, the All, Carer and Supervisor tabs, the Filters panel (status,
  date added range, pay band, staff type), the table, its empty state and
  pagination.
- Add Staff shows the base fields for an admin role and the extra fields for
  Supervisor and Carer, validates them, and confirms with the Figma toast
  ("Staff added successfully").
- The staff profile renders the Overview for each status (active, pending
  verification, invited, suspended, deactivated), the actions menu for its
  state, and Edit.
- Suspend and Deactivate open their dialogs, validate, and change the status
  with the Figma toast.
- Competencies and Certificates show their list, the "select one" state and the
  selected item's details.
- Wallets & Payouts shows the configured and the not configured states, and the
  bank details and payout configuration dialogs.
- Staff Types shows the metric cards, the All, Active and Archived tabs, the
  card grid with its empty state, the detail page with Archive, and the Create
  and Edit Staff Type dialog.
- Scope features 9, 10, 13 and 14 are not covered by this. Reconcile them with
  this structure.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect staff management module` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
