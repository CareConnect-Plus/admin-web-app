# 0028 · Admin Management UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How Super Admins manage the platform's own admin accounts. Scope feature 13 has
no spec. The Figma section (`HlaydYbHqVVzmZTPkusjmm`, node `4641:153280`) draws
the screens, and the API snapshot covers part of them under `/sys/admins`. No
spec settles the rules below.

## Assumption built on

- Only Super Admins get it. It lives at `/admins` and `/admins/[adminId]` on the
  platform portal. `/admins` stays open on the tenant portal, where it is the
  separate User Management feature and still reads "coming soon". An admin's own
  page shows not found there, and the route table keeps its one shared entry.
- Reading needs `ACCESS_MANAGEMENT.read`. Every action needs
  `ACCESS_MANAGEMENT.configure`, the level role writes use. A custom platform
  role given those permissions would get in too, as on `/plans` and `/billing`.
- The platform Settings menu lists only the five pages in the Figma: Roles,
  Admins, Sessions, System parameters, and Regulatory & Compliance. Staff,
  Notification and Organization Settings left that menu. Their addresses still
  open "coming soon" pages, and the tenant menu is unchanged.
- UI only. Data comes from `features/admins/stubs/`, marked `// STUB:`. Changes
  last until the page reloads.
- The contract has no source for: an admin detail endpoint, the Admin ID, the
  photo, MFA status, active sessions, who invited them, cancelling an
  invitation, the date and role filters, and the additional details, effective
  date and notify choice of a status change. The screens show them as drawn.
  Until there is a source, a status change applies at once.
- Suspension and deactivation reasons are a fixed list; the contract takes free
  text. A reason and an effective date from today on are required. Details are
  optional, up to 500 characters.
- The Figma draws an Edit button but no form. It changes the role only, because
  that is all the contract allows, so the name and email are locked.
- Not drawn in the Figma: Reactivate admin on a suspended admin, a confirmation
  before cancelling an invitation, and no actions on a deactivated admin, since
  deactivating is permanent. You cannot change your own status
  (`CANNOT_CHANGE_SELF`).
- Taken as slips in the Figma: Carer and Supervisor tabs on the empty list, the
  "Finance manager" role, one email on two people, figures that do not match the
  rows, an envelope icon on the date field, and "Staff added successfully",
  which reads "Admin added successfully" here.
- Sizes and spacing follow the Figma. Colours, badge tones and date format
  follow `docs/design.md`.

## Code area

- `features/admins/**`, `app/(admin)/admins/**`
- `features/shell/nav.ts` (the platform Settings menu)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `ACCESS_MANAGEMENT.read` can open the list and an
  admin. On the tenant portal `/admins` shows "coming soon" and an admin's page
  is not found.
- AC-2: The page shows the three figures, then the admins, ten to a page, with
  the status tabs and the date and role filters kept in the URL.
- AC-3: Add Admin needs a name, an email no admin uses and a role. The new admin
  shows as Pending Invitation.
- AC-4: A row opens the admin, with their account and access details.
- AC-5: A pending admin offers Cancel Invitation and Resend Invitation. An
  active one offers Edit, Suspend and Deactivate. A suspended one offers Edit,
  Reactivate and Deactivate. A deactivated one offers nothing.
- AC-6: Each action updates the admin and confirms with a toast.
- AC-7: Without `ACCESS_MANAGEMENT.configure`, no action shows.
- AC-8: With no admins, the Figma empty state shows and the figures read 0.
- AC-9: An unknown admin shows the not found page.
- AC-10: You cannot suspend or deactivate yourself.
- Lock status, TOTP enrolment details and unlocking an account are not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect admin accounts` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
