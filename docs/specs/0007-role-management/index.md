# 0007. Role management on both portals, built to the Figma frames

**Date**: 2026-12-08 **Status**: In Progress

## Summary

This spec builds Role Management: the screens where a Super Admin (platform
portal) or a Tenant Admin (tenant portal) lists roles, creates and edits a role
from a Read, Write and Configure permission matrix, turns a role on or off, and
deletes it. Both portals share one set of screens and the real roles API that
already exists; only the matrix rows and a few lines of copy differ. The layout,
spacing and copy follow the twelve Figma frames, while type sizes, control
sizes, behaviour, accessibility and colours follow `docs/design.md`. Clone, a
review summary before save, and an "already being edited" warning are left out
because neither the design nor the API has them.

## Requirements

**User stories**:

- As a Super Admin or Tenant Admin, I want to see every role in my portal with
  who holds it, so that I know how access is spread.
- As a Super Admin or Tenant Admin, I want to build a role by ticking Read,
  Write and Configure per module, so that each admin gets only the access their
  job needs.
- As a Super Admin or Tenant Admin, I want to deactivate or delete a role
  safely, so that I never strip access from people by accident.
- As an admin who may only view access settings, I want to see roles without any
  controls I cannot use.
- As an admin editing my own role, I want a warning before I lock myself out of
  this page.

**Acceptance criteria** (the contract):

_Role list (`/roles`)_

- **AC-1**: `/roles` shows the page title "Roles & Permissions", the description
  "Manage roles and control what users can access", and three stat cards, Total
  Roles, Assigned Users and Active Roles, filled from `GET /roles/summary`. It
  works on both portals, with `adminPath` choosing `/sys` or `/tenant`.
- **AC-2**: Segment tabs All, Active and Inactive filter by `status`. The
  Filters button opens a popover with one "Search roles" field (name or
  description), and the button shows a count badge while a search is set. Tab,
  search and page live in the URL through `useTableParams` (no sortable fields;
  its page is 1 based, so the API gets `page − 1`; call `clampPage(totalPages)`
  when the list arrives, which also covers deleting the last card on a page).
  The search applies on Enter or the popover's Apply button, not on every
  keystroke, and the previous page stays on screen while the next loads. A page
  holds 9 roles (3 per row). Previous and Next move between pages, and "Page X
  of Y" sits on the right. Order is the server's (built in role first).
- **AC-3**: Each role card shows the name, a status badge ("Active" in the
  success tone, "Inactive" in neutral), the description (at most two lines, then
  cut with an ellipsis), "Admins Assigned" with up to 3 avatars from
  `adminsAssigned.preview` plus a "+N" chip where N is `count` minus the avatars
  shown (no chip when N is 0), or "No admins assigned" when `count` is 0, then
  "Last modified {date}" and "By {name}" (that line is left out when
  `lastModifiedBy` is null), and a "View role" link with an arrow to
  `/roles/{id}`. Clicking anywhere on the card follows the same link (a
  stretched link overlay; the card has no other interactive children, and the
  "+N" chip is plain text). Avatars use `Person.avatarUrl`, falling back to
  initials from `Person.fullName`.
- **AC-4**: While loading, the stat cards show their loading state and the grid
  shows 3 skeleton cards. With no roles at all (All tab, no search,
  `totalItems` 0) the Figma empty panel shows ("No roles yet", its body text,
  and a "Create Role" button for admins who may create). A tab or search with no
  matches shows `NoResults` with a "Clear search" action that clears the search
  and resets the tab to All. A failed list or summary call shows
  `QueryErrorState` with Retry in that block only. If the summary response lacks
  any of the three expected numbers, that card shows "–" (never 0) and a
  development only console warning names the missing field.

_Create and edit_

- **AC-5**: `/roles/new` (breadcrumb Settings icon, Roles, Create role; title
  "Create New Role") shows Role Name (required, 2 to 60 characters after
  trimming), Role Description (required, at most 500 characters), a Role Status
  switch row (default on, hint "Active - Users can be assigned this role", or
  "Inactive - Users cannot be assigned this role" when off) and the Role
  permissions matrix. The matrix rows come from `GET /roles/modules` in the
  server's order, showing `label` and sending `key`. While the modules load, the
  matrix card shows skeleton rows. If they fail, the card shows
  `QueryErrorState` with Retry, Save stays visible, and a submit is refused
  until the modules load. Field messages: "Enter a role name", "Role name must
  be 2 to 60 characters", "Enter a role description", "Description must be 500
  characters or fewer".
- **AC-6**: In each matrix row, ticking Write or Configure also ticks Read.
  Unticking Read also unticks Write and Configure. Write and Configure never
  tick each other.
- **AC-7**: Saving with no box ticked shows "Please select at least one
  permission before saving." under the matrix card. Save Role is never greyed
  out for invalid values. After a failed submit, focus moves to the first
  invalid control and the form announces how many fields need attention (the
  `Form` kit behaviour).
- **AC-8**: Save sends `POST /roles` with the trimmed name and description,
  `status` (`active ? "ACTIVE" : "INACTIVE"`), and only the rows with at least
  one flag ticked. On success the admin lands on `/roles` with the toast "Role
  created". `ROLE_NAME_TAKEN` shows "A role with this name already exists." on
  Role Name. `INVALID_NAME` and `INVALID_DESCRIPTION` show the server's message
  on their fields. `INVALID_MODULE` shows an error toast and refetches the
  module list.
- **AC-9**: `/roles/edit/{roleId}` (breadcrumb Settings icon, Roles, Role
  details, Edit role; title "Edit Role"; description "Update this role's details
  and the permissions it grants.") opens with the role's current values,
  including the Role Status switch, and matrix rows missing from the role start
  unticked. A module key the role holds that `/roles/modules` no longer lists is
  dropped from the form and from the PUT (deliberate: the server's module list
  is the truth). The form does not reinitialise on a background refetch
  (`enableReinitialize` off), so a refetch can never wipe edits. A save that
  turns the role inactive while `adminsAssigned.count` is above 0 shows the
  AC-13 deactivate warning first. "Save Changes" is wrapped in `DisabledReason`
  "No changes yet" until something changes. Save sends `PUT /roles/{roleId}`
  with the whole matrix (as in AC-8). On success the admin lands on
  `/roles/{roleId}` with the toast "Role updated". The error mapping of AC-8
  applies.
- **AC-10**: On Create or Edit with unsaved changes, Cancel opens a warning
  `ConfirmDialog` ("Discard changes?", "Your changes to this role will be
  lost.", confirm "Discard") and leaving with the browser (reload, close tab)
  shows the browser's own prompt. Clicking the breadcrumb or a sidebar link with
  unsaved changes opens the same "Discard changes?" dialog. After a successful
  save the form resets before navigating, so neither prompt fires on the
  redirect. With no changes, Cancel leaves at once: Create returns to `/roles`,
  Edit to `/roles/{roleId}`.

_Role details (`/roles/{roleId}`)_

- **AC-11**: The details page shows the breadcrumb (Settings icon, Roles, Role
  details), the role name with its status badge, the description, and Delete and
  Edit buttons on the right. The left column holds the "Role information" card
  (Role name, Last Modified, Modified By with an initials avatar, since
  `ModifiedBy` carries no image), the "Admins Assigned" card, the "Role Status"
  card with its switch, and, for built in roles only, the tinted note: platform
  "Platform access" with the Figma text, tenant "Full tenant access" with the
  Figma text. The right column holds "Role permissions" with the hint "Review
  the access granted to this role across your tenant." (tenant) or "…across the
  platform." (platform), and a read only matrix of every module from
  `GET /roles/modules`, with ticked boxes for granted flags. Each read only box
  tells screen readers "Granted" or "Not granted".
- **AC-12**: With `adminsAssigned.count` above 0, the avatar row in "Admins
  Assigned" is a button ("View all N admins") that opens a dialog "Admins
  assigned to {role name}", listing each admin from `GET /roles/{roleId}/users`:
  avatar, full name, email, account status badge (`humanizeEnum` label; `ACTIVE`
  in the success tone, anything else neutral), and "Assigned {date}". The list
  is not paginated (the endpoint returns an array). The dialog shows a skeleton
  while loading and an error with Retry on failure. With `count` 0 the card
  reads "No admins assigned" and has no button.
- **AC-13**: The Role Status switch applies straight away. Turning it on sends
  `PATCH /roles/{roleId}/status` and toasts "Role activated". Turning it off
  with `adminsAssigned.count` 0 does the same and toasts "Role deactivated".
  Turning it off with `count` above 0 first opens a warning `ConfirmDialog`
  ("Deactivate role?", "{N} admins hold {role name}. They lose its permissions
  until you reactivate it, and the role can't be assigned while inactive.",
  confirm "Deactivate"). The switch follows `detail.status`. It moves only once
  the change is confirmed, ignores clicks (`aria-busy`) while a request runs,
  and stays put if the dialog is cancelled. If the call fails, the switch goes
  back to its previous position and an error toast shows. Inside the dialog, a
  failure keeps the dialog open (the design.md action contract) as well.
- **AC-14**: Delete with `adminsAssigned.count` above 0 opens the
  `BlockingDialog` "Role cannot be deleted" ("This role is currently assigned to
  {N} users. Reassign these users to another role before deleting it.").
  Otherwise it opens the danger `ConfirmDialog` "Delete role?" ("Are you sure
  you want to delete the **{role name}** role? This action cannot be undone.
  Users currently assigned to this role will need to be reassigned before the
  role can be deleted.", confirm "Delete role"). Success removes the
  `detail(id)` and `users(id)` queries, then goes to `/roles` with the toast
  "Role deleted". A `409 ROLE_IN_USE` closes the confirm and opens the blocking
  dialog, using the count from `details.assignedUsers`.
- **AC-15**: When `editable` is false, Edit and the status switch stay visible
  but are wrapped in `DisabledReason` "Built in roles cannot be changed". When
  `deletable` is false, Delete gets the same wrapper. `<Can>` sits outside
  `DisabledReason`. Opening `/roles/edit/{id}` for a role with `editable` false
  shows a state panel with that message and a "Back to role" link, never the
  form. A `409 SYSTEM_ROLE_LOCKED` from any call shows an error toast and
  returns to `/roles/{roleId}`.

_Access_

- **AC-16**: `ROUTE_PERMISSIONS` gives `/roles` `ACCESS_MANAGEMENT.read` (as
  today), and `/roles/new` and `/roles/edit` `ACCESS_MANAGEMENT.configure`, on
  both portals. Create Role (header and empty state), Edit, Delete and the
  status switch are wrapped in `<Can permission="ACCESS_MANAGEMENT.configure">`.
  An admin with only `ACCESS_MANAGEMENT.read` sees the list and the details page
  with none of those controls (the header badge alone shows the status), and is
  sent home when opening the create or edit URL. The two new route entries are
  page level only and add no sidebar item.
- **AC-17**: When the role being changed is the signed in admin's own
  (`user.role.id`), and the change leaves `ACCESS_MANAGEMENT.configure` or
  `ACCESS_MANAGEMENT.read` unticked, or makes the role inactive (edit save or
  status switch), a warning `ConfirmDialog` shows first ("You'll lose access to
  Roles", "This change removes your own access to manage roles. Another admin
  will need to restore it.", confirm "Save anyway"). After any successful change
  to the admin's own role (edit, status), the app awaits a fresh `/auth/me`,
  then dispatches `login(toAdminUser(me))` so permissions, `role` and
  `canManageAccess` all update, then navigates. The nav and the guard update
  straight away (the guard sends the admin home if `/roles` is no longer
  allowed). If `/auth/me` fails, a toast reads "Saved, but your permissions
  could not be refreshed. Reload the page." and navigation goes ahead.

_Failure and fidelity_

- **AC-18**: `ROLE_NOT_FOUND` on the details or edit page shows a state panel
  "This role no longer exists" with a "Back to Roles" link. Every failed
  mutation shows `notify.error` with the title "Could not create role", "Could
  not update role", "Could not change role status" or "Could not delete role",
  and the body `messageOf(error)` (spec 0006's normalised message, which already
  falls back for network errors and timeouts). Dialog actions follow the
  design.md action contract (a failure keeps the dialog open). Edits are last
  write wins (no lock).
- **AC-19**: At 1440 pixels wide each screen matches its Figma frame in layout,
  spacing and copy. Type sizes and control sizes follow `docs/design.md` and the
  shared components, not the frame: descriptions and labels are 14px
  (`text-sm`), the page title 24px (`text-2xl`), buttons 40 or 44px (`md`,
  `lg`), and inputs 40px (the `Input` component's `h-10`), where the frames show
  16px, 28px and 48px. Other deliberate differences: colours are the nearest
  semantic tokens, Save is never greyed out for invalid values (AC-7) and is
  blocked by state only with "No changes yet" on Edit (AC-9), dates use
  `formatDate`, and these copy slips are fixed: the tenant create frame's second
  "Role Name" label reads "Role Description", the Edit Role description (AC-9),
  the platform permissions hint (AC-11), "Operations Manger" fixture text reads
  "Operations Manager", and the Clinical Manager card gets its missing "By".
- **AC-20**: The MSW `roles` group answers every endpoint in the API surface
  below on both portal prefixes, backed by the mock store, with each faked
  backend rule marked `STUB:` and each unconfirmed field or code marked
  `ASSUMED:`.

## Decision

**Chosen option**: Option 1: Dedicated pages per the Figma, one shared screen
set for both portals, on the live roles API

Build list, details, create and edit as their own App Router pages under
`app/(admin)/roles/`, sharing feature components in `features/roles/` and the
existing `rolesApi`, with server state in React Query, forms in Formik through
`useRoleFormController`, and the portal chosen only by `adminPath` and the
module list.

**Implementation skills**: `tanstack-query` (`.claude/skills/tanstack-query/`) ·
`msw` (`.claude/skills/msw/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Design source**: Figma file `HlaydYbHqVVzmZTPkusjmm` (CareConnect Admin Back
Office). `/develop` pulls each frame with `get_design_context` and
`get_screenshot`, and maps values to the tokens in `app/globals.css`.

| Screen         | Platform frame             | Tenant frame                 |
| -------------- | -------------------------- | ---------------------------- |
| List, empty    | `4057:30464`               | `4057:25970`                 |
| List, filled   | `4057:30541`               | `4057:26047`                 |
| Create, empty  | `4098:22920`               | none (use platform)          |
| Create, filled | `4098:23477`               | `4098:21322`                 |
| Details        | `4057:30652` (custom role) | `4057:26332` (built in role) |
| Edit           | `4098:24398`               | none (use platform)          |
| Delete confirm | `4057:30908`               | shared                       |
| Delete blocked | `4057:31052`               | shared                       |

The admins list dialog, the deactivate and self lockout warnings, the discard
prompt and the not found panel have no frame: build them from the design.md
dialog and state patterns.

**Conflict rule**: `docs/design.md` says it wins over any Figma frame. This spec
makes one local override: Figma wins on layout, spacing and copy for these
screens. `docs/design.md` keeps everything else: type sizes, font weights,
control sizes, icon sizes, radius, shadow, page padding, behaviour,
accessibility and colour tokens, so these screens match the rest of the app
(decided 2026-12-08). Obvious copy slips are fixed (AC-19).

**Data model sketch** (client side only, no persistence; types already in
`features/roles/types.ts`):

| Type                   | Fields                                                                                                                                                               | Notes                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `RoleCard`             | `id`, `name`, `description`, `status: RoleStatus`, `isSystem`, `adminsAssigned { count, preview: Person[] }`, `lastModifiedAt`, `lastModifiedBy: ModifiedBy \| null` | list item                                                                                                            |
| `RoleDetail`           | the card fields plus `editable`, `deletable`, `createdAt`, `permissions: ModulePermission[]`                                                                         | details and edit                                                                                                     |
| `ModulePermission`     | `module`, `label`, `read`, `write`, `configure`                                                                                                                      | one matrix row of a role                                                                                             |
| `PermissionModule`     | `key`, `label`                                                                                                                                                       | one row from `/roles/modules`                                                                                        |
| `AssignedUser` (new)   | `userId`, `fullName`, `email`, `accountStatus`, `avatarUrl \| null`, `assignedAt`                                                                                    | from `Schema<"AssignedUser">` with a `keyof` test                                                                    |
| `RoleSummary` (new)    | `totalRoles`, `assignedUsers`, `activeRoles` (all numbers)                                                                                                           | **ASSUMED** field names, hand written: the snapshot wrongly points `/roles/summary` at the sessions `Summary` schema |
| `RoleFormValues` (new) | `name: string`, `description: string`, `active: boolean`, `matrix: Record<string, { read; write; configure }>`                                                       | keyed by module key; every module from `/roles/modules` has an entry                                                 |

**State transitions** (role status): `ACTIVE ⇄ INACTIVE` through the details
switch or the edit form. A new role starts in the status chosen on create
(default `ACTIVE`). A built in role never changes. Delete is allowed only from a
state where `adminsAssigned.count` is 0 and the role is not built in, and it
ends the role.

**API surface** (all exist in the snapshot; prefix `/api/v1/admin/{sys|tenant}`
via `adminPath`; bearer auth; every call may also return 401 and 403 as in spec
0006):

| Endpoint                 | Method | Key inputs                                                             | Key outputs                                  | Auth                                          | Key errors                                                                         |
| ------------------------ | ------ | ---------------------------------------------------------------------- | -------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------- |
| `/roles`                 | GET    | `status` (ALL, ACTIVE, INACTIVE), `search`, `page` (0 based), `size` 9 | `Page<RoleCard>`                             | `ACCESS_MANAGEMENT.read`                      | 400 `INVALID_STATUS`                                                               |
| `/roles/summary`         | GET    | none                                                                   | `RoleSummary` (ASSUMED)                      | read                                          | none special                                                                       |
| `/roles/modules`         | GET    | none                                                                   | `PermissionModule[]` (6 platform, 11 tenant) | read                                          | none special                                                                       |
| `/roles/{roleId}`        | GET    | `roleId`                                                               | `RoleDetail`                                 | read                                          | 404 `ROLE_NOT_FOUND`                                                               |
| `/roles/{roleId}/users`  | GET    | `roleId`                                                               | `AssignedUser[]`                             | read                                          | 404 `ROLE_NOT_FOUND`                                                               |
| `/roles`                 | POST   | `name`, `description`, `status`, `permissions[]`                       | `RoleDetail` (201)                           | `ACCESS_MANAGEMENT.configure` (ASSUMED level) | 400 `INVALID_NAME`, `INVALID_DESCRIPTION`, `INVALID_MODULE`; 409 `ROLE_NAME_TAKEN` |
| `/roles/{roleId}`        | PUT    | as POST; replaces the whole matrix                                     | `RoleDetail`                                 | configure                                     | as POST; 404; 409 `SYSTEM_ROLE_LOCKED`                                             |
| `/roles/{roleId}/status` | PATCH  | `{ status }`                                                           | `RoleDetail`                                 | configure                                     | 404; 409 `SYSTEM_ROLE_LOCKED`                                                      |
| `/roles/{roleId}`        | DELETE | `roleId`                                                               | 204                                          | configure                                     | 404; 409 `ROLE_IN_USE` (`details.assignedUsers`), `SYSTEM_ROLE_LOCKED`             |
| `/auth/me`               | GET    | none                                                                   | `Me`                                         | signed in                                     | used for AC-17's refresh                                                           |

**Query keys** (extend `rolesKeys`, rooted at `["roles"]`): `list(params)`,
`summary()`, `modules()`, `detail(id)`, `users(id)`. Every role mutation
invalidates `rolesKeys.all`. `modules()` uses `staleTime: Infinity` for the
session. Create seeds nothing (it lands on the list). Edit and status write the
returned `RoleDetail` into `detail(id)` before invalidating.

**Routes**:

| Path                   | Page    | Route permission                                        |
| ---------------------- | ------- | ------------------------------------------------------- |
| `/roles`               | list    | `ACCESS_MANAGEMENT.read` (exists)                       |
| `/roles/new`           | create  | `ACCESS_MANAGEMENT.configure` (new entry)               |
| `/roles/{roleId}`      | details | read (matched by `/roles`)                              |
| `/roles/edit/{roleId}` | edit    | `ACCESS_MANAGEMENT.configure` (new entry `/roles/edit`) |

The edit page sits at `/roles/edit/{roleId}`, not `/roles/{roleId}/edit`,
because the route map matches whole segment prefixes and has no wildcard. This
keeps the shared guard unchanged (see rationale.md).

**Value sourcing**:

| Action                  | Value produced or displayed               | Source                                                                                                                                  |
| ----------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Stat cards              | Total Roles, Assigned Users, Active Roles | `GET /roles/summary` → `totalRoles`, `assignedUsers`, `activeRoles` (ASSUMED names, check the live response in the first slice)         |
| Card                    | avatars and "+N"                          | `adminsAssigned.preview` (max 3) and `count`; N = `count − preview.length`                                                              |
| Card, details           | "Last modified {date}", "By {name}"       | `lastModifiedAt` through `formatDate`; `lastModifiedBy.name`                                                                            |
| Avatar                  | image or initials                         | `avatarUrl`; when null, initials from the first letters of the first two words of `fullName`                                            |
| Pagination              | "Page X of Y"                             | `page + 1`, `totalPages` (at least 1)                                                                                                   |
| Matrix rows             | module order and label                    | `GET /roles/modules`                                                                                                                    |
| Matrix values           | ticked boxes                              | `RoleDetail.permissions` matched by `module` key; a missing key is all false                                                            |
| Built in note           | which note shows                          | `isSystem` plus the signed in admin's `portal`                                                                                          |
| Edit and Delete blocked | the block                                 | `editable`, `deletable` from `RoleDetail`                                                                                               |
| Delete dialog choice    | blocked or confirm                        | `adminsAssigned.count` from `RoleDetail`; on 409, `details.assignedUsers`                                                               |
| Deactivate warning      | "{N} admins"                              | `adminsAssigned.count`                                                                                                                  |
| Self lockout            | "is this my role?"                        | `user.role.id` from the auth slice (`AdminUser.role`) against `roleId`                                                                  |
| Self lockout            | "does this remove my access?"             | the form's or the switch's new values: `matrix.ACCESS_MANAGEMENT.configure` or `.read` false, or status `INACTIVE`                      |
| Permission refresh      | the admin's new user record               | `GET /auth/me` → `toAdminUser` → `login`                                                                                                |
| Modified By avatar      | initials                                  | `ModifiedBy.name` (no image field on `ModifiedBy`)                                                                                      |
| List page sent to API   | `page`                                    | URL page (1 based, from `useTableParams`) minus 1                                                                                       |
| Admins dialog           | status badge tone                         | `accountStatus`: `ACTIVE` is success, anything else neutral                                                                             |
| Field limits            | 2 to 60, 500                              | `LIMITS.role.name` and `LIMITS.role.description` in `lib/limits.ts` (from the API error docs; the snapshot has no `maxLength` for them) |
| Admins dialog           | rows                                      | `GET /roles/{roleId}/users`; status label through `humanizeEnum(accountStatus)`                                                         |

**Key invariants**:

- A saved role always has at least one ticked flag (client check; AC-7).
- In every matrix row, Write or Configure implies Read (AC-6). The payload
  builder enforces it too, so a bug in the UI cannot send Write without Read.
- The payload lists only rows with a ticked flag; modules left out get no access
  (API rule).
- Write controls are hidden by permission and blocked by record state, never the
  other way round.
- A role form never reinitialises from a background refetch while open.
- No module key list is hardcoded in this feature; matrix rows come only from
  `/roles/modules`.
- Nothing in this feature changes `TENANT_MODULES` or the route guard's
  matching.

**Security model**: The API checks every call; the UI only hides and routes.
Reading roles needs `ACCESS_MANAGEMENT.read`. Creating, editing, changing status
and deleting need `ACCESS_MANAGEMENT.configure` (the level `modules.ts` assigns
to role definitions; ASSUMED until the backend confirms). Each portal sees only
its own roles through its prefix; a tenant never sees platform roles. Role
changes are access control changes, so the backend's audit log must record them
(feature 15 shows it); this feature adds no client side log. Admin emails and
names in the admins dialog are personal data shown only to admins who may read
access settings. Feature is tagged GA.

**Configuration required**: none. The `roles` endpoint group already exists in
`NEXT_PUBLIC_API_REAL` handling (spec 0006).

**Critical test scenarios**:

- Happy path: create "Care Coordinator" with Care & Staff Read and Write, land
  on the list with the toast and the new card, open it, see the matrix, verifies
  **AC-5**, **AC-8**, **AC-11**
- Flag rules: tick Configure, Read ticks too; untick Read, all three clear,
  verifies **AC-6**
- Validation: save with nothing ticked shows the message and moves focus,
  verifies **AC-7**
- Name clash: `ROLE_NAME_TAKEN` lands on the Role Name field, verifies **AC-8**
- Delete blocked: a role with 4 holders opens "Role cannot be deleted" with 4; a
  race 409 `ROLE_IN_USE` does the same, verifies **AC-14**
- Deactivate: with holders asks first; a failed PATCH puts the switch back,
  verifies **AC-13**
- Built in: Platform Owner shows Edit, Delete and switch with the reason; the
  edit URL shows the blocked panel, verifies **AC-15**
- Auth/permission: a read only admin sees no Create, Edit, Delete or switch, and
  `/roles/new` sends them home, verifies **AC-16**
- Self lockout: unticking Access Management Configure on your own role warns
  first, then refreshes your permissions and the guard sends you home, verifies
  **AC-17**
- Unsaved: Cancel on a changed form asks; on an unchanged form leaves, verifies
  **AC-10**
- Not found: a deleted role's URL shows "This role no longer exists", verifies
  **AC-18**
- Both portals: the tenant list and matrix render 11 modules with the tenant
  labels, verifies **AC-1**, **AC-5**

## Build plan

Ordered as tracer bullets: the first slice proves one real thread (list) through
every layer (route, guard, API, mock, query, page), then each later slice adds
one strand end to end, with its mock, UI and tests together.

**Files this feature creates or changes**:

- `app/(admin)/roles/page.tsx` (replace the placeholder),
  `app/(admin)/roles/new/page.tsx`, `app/(admin)/roles/[roleId]/page.tsx`,
  `app/(admin)/roles/edit/[roleId]/page.tsx`
- `features/roles/types.ts` (add `AssignedUser`, `RoleSummary`,
  `RoleFormValues`), `features/roles/api/rolesApi.ts`,
  `features/roles/api/rolesQueries.ts`
- `features/roles/matrix.ts` (flag rules, payload builder, form values from a
  role) and its test
- `features/roles/hooks/useRoleFormController.ts`,
  `features/roles/hooks/useRoleStatusToggle.ts`,
  `features/roles/hooks/useDeleteRole.ts`,
  `features/roles/hooks/useOwnRoleRefresh.ts`
- `features/roles/components/`: `RolesScreen`, `RoleCard`, `RoleCardSkeleton`,
  `RolesSummary`, `RoleDetailScreen`, `RoleForm`, `PermissionMatrix` (editable
  and read only), `AdminsAssignedCard`, `AdminsDialog`, `RoleStatusCard`,
  `SystemRoleNote`, `DeleteRoleAction`
- `components/ui/avatar.tsx` (on Base UI Avatar, initials fallback) and
  `components/patterns/avatar-stack.tsx`
- `features/permissions/routes.ts` (two entries) and its test
- `lib/limits.ts` (`role`) and its test
- `mocks/handlers/roles.ts`, `mocks/fixtures/roles.ts` (tenant modules from the
  Figma, ASSUMED keys; one fixture role per stub admin so self lockout can be
  tried)

**Tasks**:

1. [x] Tracer bullet, the list: add `summary` and the `RoleSummary` type
       (ASSUMED, checked against the live dev response), mock `summary`, build
       `RolesScreen` with header, `MetricGroup`, tabs, Filters popover search,
       card grid, pagination and all four states, replacing the placeholder
       page, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-20**
2. [x] `Avatar` and `AvatarStack` with initials fallback, used by the cards,
       satisfies **AC-3**
3. [x] Details read path: `detail`, `modules`, `users` calls, queries and mocks;
       `RoleDetailScreen` with info card, admins card and dialog, built in note
       and read only `PermissionMatrix`; not found panel, satisfies **AC-11**,
       **AC-12**, **AC-18**, **AC-20**
4. [x] Route map entries for `/roles/new` and `/roles/edit`, with guard tests
       that `/roles/new` and `/roles/edit/x` resolve to the `configure` entries
       and `/roles/x` to `read`, plus `<Can>` around every write control so far,
       satisfies **AC-16**
5. [x] `matrix.ts` (flag rules, payload builder with status mapping, Write
       implies Read enforcement, empty rows dropped and unknown keys dropped,
       values from `RoleDetail` plus modules) with unit tests for each of those
       rules, satisfies **AC-6**, **AC-8**, **AC-9**
6. [x] Create: `LIMITS.role`, `useRoleFormController` (Yup schema, error
       mapping), `RoleForm` with editable matrix and the at least one permission
       rule, create mock with STUB name clash, `/roles/new` page, discard prompt
       and `beforeunload`, satisfies **AC-5**, **AC-6**, **AC-7**, **AC-8**,
       **AC-10**, **AC-20**
7. [x] Edit: `update` call and mock, `/roles/edit/{roleId}` page reusing
       `RoleForm` with "No changes yet", built in blocked panel, satisfies
       **AC-9**, **AC-10**, **AC-15**
8. [x] Status: `updateStatus` call and mock, `RoleStatusCard` with optimistic
       switch, deactivate warning and revert on failure, satisfies **AC-13**,
       **AC-15**
9. [x] Delete: `remove` call and mock (STUB 409 `ROLE_IN_USE` and
       `SYSTEM_ROLE_LOCKED`), `DeleteRoleAction` with confirm and blocking
       dialogs, satisfies **AC-14**, **AC-15**, **AC-18**
10. [x] Self lockout: `useOwnRoleRefresh` (await `/auth/me`,
        `login(toAdminUser(me))`, failure toast) and the warning in the edit
        save and the status switch; make the mock `/auth/me` build the matrix of
        a stub admin's role from the mock store, so the lockout and refresh can
        be shown end to end in mock mode, satisfies **AC-17**, **AC-20**
11. [x] Fidelity pass: compare each screen to its frame at 1440 wide with
        Playwright screenshots, fix drift (except type and control sizes,
        AC-19), apply the copy fixes, add any new text pairs to
        `design/contrast-pairs.json`, satisfies **AC-19**. None were needed
        (checked 2026-12-08): every pair the role screens draw is already
        listed, since `card` is the same white as `background` (design.md).
12. [x] Viewer fixture (added 2026-12-08 after `/check verify`): add a row to
        `FIXTURES` in `mocks/fixtures/stubMe.ts` for `viewer@careconnect.test`,
        portal `PLATFORM`, role name "Access Viewer", not built in, grants
        `[["ACCESS_MANAGEMENT", "r"]]` only, placed before the catch all `null`
        row (which must stay last). Add no role to the mock store, so `stubMe`
        keeps the fixture matrix and the stat cards stay at 6, 11 and 5. The new
        row takes n=9 and the catch all row moves to n=10, so in
        `stubMe.test.ts` switch the hand built ids (`fixtureRole` and the
        `me.id` check, both `00000000000${n}`) to `String(n).padStart(12, "0")`,
        move the `someone@careconnect.test` entry to n=10 and `fixtureRole(10)`,
        and add a `rows` entry for `viewer@careconnect.test`, `PLATFORM`,
        "Access Viewer", n=9, `fixtureRole(9)`, plus a check that it holds only
        `ACCESS_MANAGEMENT.read` with `canManageAccess` false. It gives the
        AC-16 verify steps a real read only admin, since
        `readonly@careconnect.test` holds no Access Management and never reaches
        Roles. Supports **AC-16**

## Consequences

**Positive**:

- One screen set serves both portals; the second portal costs only module data
  and two copy lines.
- Matrix rows come from the server, so new modules show up with no frontend
  change.
- Built on the live contract from day one; the mocks only stand in for local
  work and tests.

**Negative / tradeoffs**:

- The stat cards rest on ASSUMED field names until the backend fixes the
  `Summary` schema clash; a wrong guess shows zeros.
- Edits are last write wins; two admins editing one role can overwrite each
  other silently.
- `/roles/edit/{id}` is a less natural URL than `/roles/{id}/edit`.
- The scope row's clone, review summary and edit lock are not delivered; the
  scope's done line must change to match.
- The mock `/auth/me` must start reading role matrices from the mock store (task
  10), which touches the shared auth mock.

**Neutral**:

- Adds `Avatar` and `AvatarStack`, which the admin accounts and supervisors
  features can reuse.
- `TENANT_MODULES` stays as it is and still disagrees with the live module keys
  (follow up below).

## Follow-up

- [ ] Backend: rename the roles summary schema so it no longer clashes with the
      sessions `Summary`, then `yarn api:pull`, `yarn api:types`, and replace
      the ASSUMED `RoleSummary` with `Domain<Schema<...>>` plus a `keyof` test.
- [ ] Backend: confirm `ACCESS_MANAGEMENT.configure` is the level that guards
      role writes.
- [ ] Spec 0003 follow up: align `TENANT_MODULES`, `MODULE_LABELS` and the
      tenant route map with the live keys from `/roles/modules` (11 modules),
      since route guards depend on them.
- [ ] Browser Back with unsaved changes leaves Create or Edit without the
      "Discard changes?" dialog (AC-10 names only reload, close tab, links and
      Cancel). Catching it needs a guard entry in the history stack, which
      leaves a dead Back press after a save, so decide with design whether it is
      worth it before building (found by `/check review`, 2026-12-08).
- [ ] With the later edit lock: warn on save when the role's `lastModifiedAt`
      changed since the form opened (left out here as a half lock).
- [ ] Scope: update feature 12's done line to this spec's acceptance criteria;
      enroll clone, a review summary before save, and an edit lock ("being
      edited by") as a later feature once design and an endpoint exist.
- [ ] `tanstack-query` and `msw` skills are installed in `.claude/skills/` but
      not listed under root `AGENTS.md` `## Agent skills`; both reach every
      feature's data layer, so they belong at root.
- [ ] Feature 11 (session safeguards) owns the "Your role permissions have been
      updated." message when another admin changes your role; this spec only
      refreshes after your own change.
