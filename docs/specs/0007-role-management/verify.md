# Verify: Role management · spec 0007 · updated 2026-12-08

_Steps derived from spec 0007 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. Milestone 1 (the role list) only; later
milestones append their steps here._

To try it in mock mode, every API group must be mocked (`NEXT_PUBLIC_API_REAL`
empty): the roles mock rejects a real token, so it cannot pair with a real
`auth` group. Sign in as `platform@careconnect.test` (platform portal) or any
other `@careconnect.test` email (Tenant Admin); the code prints in the console.

For the read only steps (AC-16), sign in as `viewer@careconnect.test` (platform
portal, only `ACCESS_MANAGEMENT.read`, build plan task 12). Do not use
`readonly@careconnect.test`: it holds no Access Management, so the guard sends
it home from every Roles page. The viewer is on the platform portal only: the
route guard and `<Can>` do not depend on the portal, and the tenant read only
case is covered by the `RolesScreen.test.tsx` test "hides Create Role from an
admin who may only view access settings". The mock store lives in memory and resets on
every page reload (spec 0006 AC-18), so a step that needs a change to survive
a reload sits under "Real backend only" at the end.

## UI / manual

- [x] Open `/roles` as `platform@careconnect.test` → title "Roles &
      Permissions", the description line, and stat cards Total Roles 6, Assigned
      Users 11, Active Roles 5 (milestone 4 added the Access Admin fixture) →
      AC-1
- [x] Open `/roles` on the tenant portal → the tenant roles (Tenant Admin,
      Clinical Manager, KYC Officer, Finance Officer) and no platform role →
      AC-1
- [x] Press the Inactive tab → only Support Admin; the URL gains `tab=inactive`
      → AC-2
- [x] Filters → type "tickets" → Enter → only Support Admin, `search=tickets` in
      the URL, the Filters button shows a "1" badge; typing alone fetches
      nothing → AC-2
- [x] With more than 9 roles, Next moves to page 2 ("Page 2 of N"); the cards of
      page 1 stay until page 2 arrives; open `?page=99` → the URL drops to the
      last page → AC-2
- [x] The Operations Admin card shows the Active badge (success tone), its
      description, 3 initials avatars plus "+1", "Last modified 17 Nov 2026",
      "By Stub Platform Owner" and "View role" → AC-3
- [x] Click anywhere on a card → `/roles/{id}`; Tab reaches one "View role" link
      per card → AC-3
- [x] A long description stops after two lines with an ellipsis → AC-3
- [x] Billing Analyst reads "No admins assigned"; Support Lead has no "By" line
      → AC-3
- [x] Throttle the network → 3 skeleton cards and skeleton figures while loading
      → AC-4
- [x] `?tab=active&search=zzz` → "No results match these filters" with Clear
      search → pressing it clears the search and returns to All → AC-4
- [x] Remove every role from the mock store → "No roles yet" panel with a Create
      Role button → AC-4
- [x] Make `GET /roles` fail → Retry shows in the grid only, the stat cards
      still show their figures (and the reverse for `/roles/summary`) → AC-4
- [x] Sign in as `viewer@careconnect.test` → no Create Role in the header or
      the empty panel → AC-16
- [x] As that admin, open `/roles/new` and `/roles/edit/x` → sent home; `/roles`
      and `/roles/x` open → AC-16

## Value sourcing

- [x] Stat cards come from `GET /roles/summary` `totalRoles`, `assignedUsers`,
      `activeRoles` (ASSUMED names): against the live backend, confirm each card
      shows a number; a missing field shows "–" (never 0) and logs a `[roles]`
      warning in development → AC-1, AC-4
- [x] Avatars and "+N" come from `adminsAssigned.preview` (at most 3) and
      `count`: a role with count 4 and 3 previews shows "+1"; count 2 with 2
      previews shows no chip → AC-3
- [x] "Last modified {date}" uses `formatDate` in Africa/Lagos: a
      `lastModifiedAt` of `2026-11-17T23:30:00Z` shows "18 Nov 2026" → AC-3
- [x] "By {name}" comes from `lastModifiedBy.name`, left out when it is null →
      AC-3
- [x] Avatar initials come from the first letters of the first two words of
      `fullName`, an image when `avatarUrl` is set → AC-3
- [x] "Page X of Y" is URL page and `totalPages`; the API receives `page − 1`
      (URL page 2 sends `page=1`) and `size=9` → AC-2

## Commands

- [x] `yarn test features/roles features/permissions components/patterns` → all
      pass → AC-1 to AC-4, AC-16, AC-20
- [x] `yarn lint` and `npx tsc --noEmit` → clean

## Acceptance criteria coverage

- AC-1: header and stat card steps · AC-2: tab, search and page steps · AC-3:
  card steps · AC-4: loading, empty, no results and error steps · AC-16: read
  only admin steps (create and edit pages land in milestone 3) · AC-20: the
  summary and list mocks behind every step above
- Not yet covered (later milestones): AC-5 to AC-15, AC-17 to AC-19

## Milestone 2: role details (added 2026-12-08)

### UI / manual

- [x] As `platform@careconnect.test`, open Operations Admin from the list →
      `/roles/{id}` shows the breadcrumb (Settings icon, Roles, Role details),
      "Operations Admin" with an Active badge, its description, and Edit on the
      right → AC-11
- [x] On the same page, "Role information" shows Role name, Last Modified "17
      Nov 2026" and Modified By with an initials avatar → AC-11
- [x] "Role permissions" reads "…across the platform." and lists 6 modules;
      Tenant Management shows Read and Write ticked, Configure empty; a screen
      reader says "Granted" or "Not granted" per box → AC-11
- [x] Click the avatar row ("View all 4 admins") → dialog "Admins assigned to
      Operations Admin" lists 4 admins with avatar, name, email, status badge
      and "Assigned {date}" → AC-12
- [x] Open Billing Analyst → "No admins assigned" and no button → AC-12
- [x] Open Platform Owner → Edit is blocked with "Built in roles cannot be
      changed" on hover and focus, and the "Platform access" note shows → AC-11,
      AC-15
- [x] Sign in to a tenant (any other `@careconnect.test` email) and open Tenant
      Admin → "Full tenant access" note, "…across your tenant." hint, 11 modules
      all ticked → AC-11
- [x] Open `/roles/20000000-0000-4000-8000-999999999999` → "This role no longer
      exists" with "Back to Roles" → AC-18
- [x] As `viewer@careconnect.test`, open any role → the details page shows, with
      no Edit control → AC-16

### Value sourcing

- [x] Matrix rows follow `GET /roles/modules` order and labels: change the mock
      list order and the table follows → AC-11
- [x] Matrix values come from `RoleDetail.permissions` by key: a key missing
      from the role shows unticked, a key missing from the modules list does not
      show → AC-9, AC-11
- [x] Built in note follows `isSystem` plus the admin's portal: a custom role
      shows no note; the platform and tenant notes differ → AC-11
- [x] Edit block follows `editable`: Platform Owner blocked, Operations Admin a
      link to `/roles/edit/{id}` → AC-15
- [x] Modified By avatar is initials from `ModifiedBy.name` (no image field) →
      AC-11
- [x] Dialog rows come from `GET /roles/{id}/users`; badge tone is success for
      `ACTIVE`, neutral otherwise (on Operations Admin, Halima Sani is
      `SUSPENDED` in the mock and shows a neutral "Suspended") → AC-12

### Commands

- [x] `yarn test features/roles` → all pass, including
      `RoleDetailScreen.test.tsx` and `matrix.test.ts` → AC-11, AC-12, AC-15,
      AC-16, AC-18

### Coverage added

- AC-11, AC-12, AC-18: details steps above · AC-15: Edit block only (Delete and
  the status switch arrive in milestones 3 and 4) · AC-16: Edit hidden for read
  only admins

## Milestone 3: create and edit (added 2026-12-08)

### UI / manual

- [x] As `platform@careconnect.test`, open `/roles/new` → breadcrumb (Settings
      icon, Roles, Create role), "Create New Role", Role Name, Role Description,
      Role Status on with "Active - Users can be assigned this role", and 6
      unticked matrix rows → AC-5
- [x] Switch Role Status off → hint reads "Inactive - Users cannot be assigned
      this role" → AC-5
- [x] Tick Platform Monitoring Configure → Read ticks too, Write stays empty;
      untick Read → all three clear → AC-6
- [x] Press Save Role on the empty form → "Enter a role name", "Enter a role
      description" and "Please select at least one permission before saving.";
      focus moves to Role Name; Save stays enabled → AC-5, AC-7
- [x] Fill name and description only, then save → focus moves to the first
      matrix box → AC-7
- [x] Type " A " as the name and save → "Role name must be 2 to 60 characters" →
      AC-5
- [x] Create "Care Coordinator" with Tenant Management Read and Write → lands on
      `/roles` with "Role created" and the new card → AC-8
- [x] Create a role named "operations admin" → "A role with this name already
      exists." under Role Name → AC-8
- [x] Type in the name, then press Cancel → "Discard changes?" with "Your
      changes to this role will be lost."; Discard goes to `/roles` → AC-10
- [x] Type in the name, then click the Roles breadcrumb or a sidebar link → the
      same dialog; Cancel keeps you on the form → AC-10
- [x] Type in the name, then reload → the browser's own leave prompt → AC-10
- [x] Press Cancel on an untouched form → leaves at once → AC-10
- [x] Open `/roles/edit/{Operations Admin id}` → "Edit Role", the update
      description, the role's values filled in, and Save Changes blocked with
      "No changes yet" → AC-9
- [x] Tick a box, save → lands on the role with "Role updated" and the new
      matrix → AC-9
- [x] Switch status off on Operations Admin and save → "Deactivate role?" with
      "4 admins hold Operations Admin…"; Cancel saves nothing, Deactivate saves
      it inactive → AC-9, AC-13
- [x] Do the same on Billing Analyst (no holders) → saves with no warning → AC-9
- [x] Open `/roles/edit/{Platform Owner id}` → "Built in roles cannot be
      changed" with "Back to role", never the form → AC-15
- [x] Open `/roles/edit/{unknown id}` → "This role no longer exists" → AC-18
- [x] As `viewer@careconnect.test`, open `/roles/new` and an edit URL → sent
      home → AC-16

### Value sourcing

- [x] Matrix rows on the forms come from `GET /roles/modules`: the tenant form
      shows the 11 tenant rows, the platform form 6 → AC-5
- [x] Edit values come from `RoleDetail.permissions` by key; a key the module
      list lacks is neither shown nor sent (add one to the mock store, save,
      check the stored role) → AC-9
- [x] Field limits come from `LIMITS.role` (name 2 to 60, description 500): 61
      characters and 501 characters each show their message → AC-5
- [x] The deactivate warning count comes from `adminsAssigned.count` → AC-13
- [x] The payload sends `status` from the switch and only ticked rows, Write or
      Configure always with Read (`matrix.test.ts`) → AC-8

### Commands

- [x] `yarn test features/roles lib/limits.test.ts` → all pass, including
      `CreateRoleScreen.test.tsx`, `EditRoleScreen.test.tsx` and
      `matrix.test.ts` → AC-5 to AC-10, AC-15, AC-18

### Coverage added

- AC-5 to AC-10: steps above · AC-13: the deactivate warning from the edit save
  (the status switch arrives in milestone 4) · AC-15: the edit block · AC-18:
  titled error toasts on create and update, not found on edit

## Milestone 4: status, delete and self lockout (added 2026-12-08)

`access@careconnect.test` (platform) holds the editable Access Admin role, and
the mock `/auth/me` reads that role from the mock store, so a change to it shows
on your next `/auth/me`. Use it for the self lockout steps.

### UI / manual

- [x] As `platform@careconnect.test`, open Billing Analyst (no holders) and
      switch Role Status off → it moves at once, "Role deactivated" toasts, the
      hint reads "Inactive - Users cannot be assigned this role" → AC-13
- [x] Open Support Admin (inactive) and switch it on → "Role activated" → AC-13
- [x] Open Operations Admin and switch it off → "Deactivate role?" with "4
      admins hold Operations Admin…"; Cancel leaves the switch on; Deactivate
      turns it off → AC-13
- [x] Make `PATCH /roles/{id}/status` fail, then flip a switch → it goes back,
      "Could not change role status" toasts; inside the warning, the dialog
      stays open → AC-13, AC-18
- [x] While a status request runs, clicks on the switch do nothing (`aria-busy`)
      → AC-13
- [x] Open Platform Owner → the switch and Delete stay visible but blocked with
      "Built in roles cannot be changed" on hover and focus → AC-15
- [x] Open Operations Admin and press Delete → "Role cannot be deleted", "This
      role is currently assigned to 4 users…", one Close button and a trash icon
      → AC-14
- [x] Open Billing Analyst and press Delete → "Delete role?" naming **Billing
      Analyst**; Delete role lands on `/roles` with "Role deleted" and the card
      gone → AC-14
- [x] Make the DELETE answer `409 ROLE_IN_USE` with `assignedUsers: 2` → the
      confirm closes and "Role cannot be deleted" shows 2 users → AC-14
- [x] Make the DELETE fail with a 500 → "Could not delete role" toasts and the
      confirm stays open → AC-14, AC-18
- [x] As `viewer@careconnect.test`, open a role → no switch and no Delete; the
      header badge alone shows the status → AC-16
- [x] Sign in as `access@careconnect.test`, open Access Admin, switch it off →
      "You'll lose access to Roles" with "Save anyway"; confirm → "Role
      deactivated", the sidebar drops to Dashboard and the guard sends you home
      → AC-17
- [x] As `access@careconnect.test` (fresh mock store), edit Access Admin, untick
      Access Management Configure, save → the same warning; Save anyway → lands
      on the role, then Roles writes are gone (no Edit, Delete or switch) →
      AC-17
- [x] Edit Access Admin but keep your access (tick Tenant Management Read) →
      saves with no warning, and the new permission is yours at once → AC-17
- [x] Make `GET /auth/me` fail after a change to your own role → "Saved, but
      your permissions could not be refreshed. Reload the page." and the page
      still moves on → AC-17

### Value sourcing

- [x] The switch position follows `detail.status`, then the PATCH response
      written into `detail(id)`: Support Admin loads with the switch off; flip
      Billing Analyst off, go to Roles by the breadcrumb and back by its card
      (no reload) → the switch is still off and the card reads Inactive → AC-13
- [x] The deactivate count comes from `adminsAssigned.count`: 4 on Operations
      Admin, no warning on Billing Analyst (0) → AC-13
- [x] The delete choice comes from `adminsAssigned.count`, and after a race 409
      from `details.assignedUsers` (the count in the dialog follows the 409, not
      the page) → AC-14
- [x] The switch and Delete blocks follow `editable` and `deletable` from
      `RoleDetail` → AC-15
- [x] "Is this my role?" compares `user.role.id` from the auth slice with the
      role id: as `platform@careconnect.test`, switching off Operations Admin
      shows the deactivate warning, never the lockout one → AC-17
- [x] "Does this remove my access?" reads the new values: Access Management Read
      or Configure unticked, or status inactive; Write alone does not warn →
      AC-17
- [x] The refreshed user comes from `GET /auth/me` through `toAdminUser` and
      `login`: after the change, the Redux user's `role.status`, `permissions`
      and `canManageAccess` all match the store role → AC-17

### Commands

- [x] `yarn test features/roles mocks/fixtures` → all pass, including
      `RoleDetailActions.test.tsx`, `EditRoleScreen.test.tsx`,
      `rolesQueries.test.ts` and `stubMe.test.ts` → AC-13 to AC-17, AC-20

### Coverage added

- AC-13: switch, warning, revert · AC-14: confirm, block, race 409 · AC-15:
  switch and Delete blocks · AC-16: switch and Delete hidden · AC-17: lockout
  warning from the switch and the edit save, refresh and its failure · AC-18:
  titled toasts for status and delete · AC-20: the PATCH and DELETE mocks
- Still to come: AC-19 (the fidelity pass, milestone 5)

## Milestone 5: fidelity pass · updated 2026-12-08

_Run in all mock mode at 1440 × 960 (`NEXT_PUBLIC_API_REAL= next dev`). Compare
each screen with its Figma frame from file `HlaydYbHqVVzmZTPkusjmm`. Sizes and
type follow `docs/design.md`, not the frame (decided 2026-12-08), so 14px
descriptions, 40px inputs and a 24px title are expected._

### UI / manual

- [x] Platform list, filled (`4057:30541`): header, three stat cards, tabs,
      Filters, 3 per row cards with badge, description, avatars, "Last modified"
      and "By"; Previous, Next and "Page 1 of 1" below the grid → AC-19
- [x] Platform list, empty (`4057:30464`): the 404px panel with "No roles yet",
      its text and Create Role, and the paging row still shown under it with
      both buttons off → AC-19
- [x] Create, filled (`4098:23477`): two columns, Role Name, Role Description,
      the Role Status card with a 16px semibold title and 16px padding, the
      matrix card, Cancel and Save Role on the right → AC-19
- [x] Details, platform (`4057:30652`) and tenant built in (`4057:26332`):
      Role information, Admins Assigned, Role Status, the access note, and the
      matrix with 6 platform or 11 tenant rows in the frame's order. Tenant
      Admin's description reads "Full access to all tenant modules and
      settings" → AC-19
- [x] Edit (`4098:24398`): the create layout with "Edit Role", three crumbs and
      Save Changes → AC-19
- [x] Delete confirm (`4057:30908`): body breaks after "role?"; delete blocked
      (`4057:31052`): body breaks after "users." → AC-19
- [x] While the matrix loads, "Module" stays left aligned, as it is once loaded
      → AC-19
- [x] Deliberate differences, not drift: semantic colour tokens, `formatDate`
      dates ("18 Nov 2026"), initials instead of photos, a neutral Inactive
      badge, the dialog icon in a tinted square, required asterisks, Save
      blocked only for "No changes yet" (AC-9), and built in roles showing
      Delete, Edit and the switch blocked with a reason (AC-15) → AC-19

### Commands

- [x] `yarn test features/roles components/form mocks` → all pass, including
      the delete dialog text in `RoleDetailActions.test.tsx` → AC-14, AC-19

### Coverage added

- AC-19: every frame in the Feature design table checked at 1440 wide; the
  copy slips were already fixed in milestones 1 to 4

## Real backend only (added 2026-12-08)

_These need a store that outlives a page reload, so they cannot pass in mock
mode. Run them once roles goes real (`NEXT_PUBLIC_API_REAL=auth,roles`) with a
real admin account, then tick them._

- [ ] Flip a role's status switch, reload the page → the switch, the header
      badge and the list card keep the new status → AC-13
