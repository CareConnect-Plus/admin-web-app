# 0028 · Admin Management UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How Super Admins manage the platform's own admin accounts. Scope feature 13 has
no spec. The Figma section (`HlaydYbHqVVzmZTPkusjmm`, node `4641:153280`) draws
the screens, and the API snapshot covers part of them under `/sys/admins`. No
spec settles the rules below.

## Assumption built on

- It lives at `/admins` and `/admins/[adminId]` on both portals, with one shared
  route entry. Super Admins manage the platform's admins there. Since
  2026-12-31, tenant admins manage their own organisation's admins on the same
  screens (Figma section `4642:173209`), opened from the organisation menu. Each
  portal has its own list, so an admin of the other portal is not found.
- The tenant portal differs only in its data and in the Add Admin wording. Its
  roles are Tenant Admin, Operations Manager, Finance Manager, Clinical Manager
  and Support Agent.
- The tenant contract has the admin list, inviting, resending an invitation and
  changing a role. It has no summary, and no suspend, reactivate or deactivate.
  The screens show those as drawn, on stub data.
- The tenant Figma also has a loose menu that adds Supervisor and Carer. Neither
  is offered: they are staff, and no tenant screen lists them as admin roles.
- The tenant page keeps the Figma's line about "Super Admin accounts", word for
  word. It reads like a slip, so confirm it with design.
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

### Since 2027-01-02: the platform portal uses the API

API group 27 now covers what the platform screens show. Where the points above
differ, these hold for the platform portal. The tenant portal is still on stubs,
because its contract has no detail, summary, status or cancel invitation
endpoint.

- Calls go to `/sys/admins`: `directory`, `summary`, `{id}`, `{id}/status`,
  `{id}/scheduled-status`, `{id}/invitation`, `{id}/invitation/resend` and
  `invites`. Roles come from `/sys/roles`: the form offers active ones, the
  filter offers all.
- Edit changes the name and the role. The email stays locked.
- An effective date after today schedules the change, and the server applies it
  at the start of that day in Lagos. The page shows the planned change with
  Cancel change, which the Figma does not draw. A new one replaces it.
- A pending admin's page says when the invitation expires, or that it has.
- Additional details take 2,000 characters, the API's limit.
- Each action reads the admin again first. If someone else changed them, Edit
  asks, and every other action sends nothing and shows the newest record. The
  API does not say who made the change, so the page says "someone else".
- A save whose answer is lost is never sent again on its own.
- The API can search by name, email, role and admin ID. The Figma draws no
  search box, so there is none.

## Code area

- `features/admins/**`, `app/(admin)/admins/**`
- `features/shell/nav.ts` (the platform Settings menu)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: An admin with `ACCESS_MANAGEMENT.read` can open the list and an admin of
  their own portal. An admin of the other portal is not found.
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
