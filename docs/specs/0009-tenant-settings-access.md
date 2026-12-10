# 0009. Tenant settings access from the built in role, and configure for platform session writes

**Date**: 2026-12-10 **Status**: Proposed

## Summary

A real Tenant Admin today cannot open any Settings page, because the app asks
for `ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION`, and the backend never sends
those modules to a tenant. The backend's rule for tenants is different: you need
the built in Tenant Admin role. This spec makes the app follow that rule by
adding the missing grants for an active built in tenant role in one place
(`toAdminUser`), so the route map, the sidebar and `<Can>` keep working
unchanged. It also makes write or configure imply read, as the backend says, and
moves platform session Terminate and timeout from `write` to `configure`.

## Context

The admin app decides access from one list of permission names, built by
`toAdminUser` from the module matrix in `/auth/me` (spec 0005). The route map,
the sidebar and `<Can>` all read that list. Settings pages (Roles, Admins,
Session Management, Staff Configuration, Notifications, Organization Settings)
ask for `ACCESS_MANAGEMENT.read` or `SYSTEM_CONFIGURATION.read` on both portals.

The refreshed backend contract (`lib/api/openapi.json`) says something else for
tenants. Tenant roles use 11 modules, from `DASHBOARD` to `SUPPORT`;
`ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION` exist only on the platform. The
tenant roles and sessions endpoints "need the built in Tenant Admin role", not a
module. So a real tenant admin's `/auth/me` never carries those two modules,
every Settings route is denied, and the whole Settings group disappears from the
sidebar. The mocks hid this because the stub tenant fixture lists both modules
(marked `ASSUMED` in `features/permissions/modules.ts`).

Two smaller gaps sit next to it. The contract says "write and configure include
read", but `flattenModuleAccess` only turns flags that are `true` into names, so
a matrix row with `write: true, read: false` grants no read today. And the
platform sessions group says "needs Access Management, Configure to change",
while spec 0008 gates Terminate and the timeout form on
`ACCESS_MANAGEMENT.write`. Role writes already need `configure` (spec 0007), so
only sessions are out of step.

If nothing changes, the tenant portal ships with no Settings at all, and a
platform admin with only `write` sees session controls the backend will refuse.

## Requirements

**User stories**:

- As a Tenant Admin with the built in role, I want to open every Settings page
  so that I can manage my organisation's roles, admins, sessions and settings.
- As a tenant admin on a custom role, I want Settings hidden so that I am never
  shown pages the backend will refuse.
- As a platform admin who may view but not configure access, I want to see
  sessions read only so that I never press a button that fails.

**Acceptance criteria**:

- **AC-1**: `toAdminUser(me)` adds the derived grants `ACCESS_MANAGEMENT.read`,
  `ACCESS_MANAGEMENT.write`, `ACCESS_MANAGEMENT.configure`,
  `SYSTEM_CONFIGURATION.read`, `SYSTEM_CONFIGURATION.write` and
  `SYSTEM_CONFIGURATION.configure` to `permissions` exactly when
  `me.portal === "TENANT"`, `me.assignedRole.isSystem === true` and
  `me.assignedRole.status === "ACTIVE"`. The rule lives in one exported pure
  function, `builtInTenantGrants(me): Permission[]` in
  `features/permissions/builtInRole.ts`, and `toAdminUser` appends its result to
  `flattenModuleAccess(me.permissions)` with no duplicates.
- **AC-2**: Any other caller gets no derived grants: a platform admin (even on
  the built in Platform Owner role, which gets its access from the matrix as
  today), a tenant admin on a custom role (`isSystem: false`), and a tenant
  admin whose built in role is `INACTIVE`. A tenant `/auth/me` that does carry
  `ACCESS_MANAGEMENT` or `SYSTEM_CONFIGURATION` rows grants exactly what those
  rows say plus AC-1, nothing more (fail closed, no error). No fixture yields an
  inactive built in role (`stubMe` keeps the built in fixture `ACTIVE`), so the
  `INACTIVE` test builds its `Me` by hand.
- **AC-3**: Signed in as the built in Tenant Admin, `resolveRouteAccess` allows
  `/roles`, `/roles/new`, `/roles/edit/<id>`, `/admins`, `/settings/sessions`,
  `/settings/sessions/<id>`, `/settings/staff`, `/settings/notifications` and
  `/settings`, and the sidebar shows the whole Settings group.
  `ROUTE_PERMISSIONS` and `features/shell/nav.ts` do not change.
- **AC-4**: Signed in as a tenant custom role (for example
  `finance@careconnect.test`), every path in AC-3 resolves to `"deny"`, the
  Settings group is absent from the sidebar, and opening one of those URLs
  directly sends the admin home, as the guard does today.
- **AC-5**: `flattenModuleAccess` treats `write: true` or `configure: true` as
  also granting `read` for that module, on both portals. It never makes
  `configure` imply `write`, or the other way round. Order stays API order, read
  first, with no duplicates.
- **AC-6**: `TENANT_MODULES` in `features/permissions/modules.ts` becomes the
  wire's 11 tenant modules (`DASHBOARD` to `SUPPORT`), and the two `ASSUMED`
  lines go. `PLATFORM_MODULES`, `MODULE_LABELS`, the `Permission` union and the
  total of 17 modules and 51 permissions do not change. `types.test.ts` checks
  11 tenant modules.
- **AC-7**: The mock fixtures follow the wire. The stub Tenant Admin fixture
  (`[null, "TENANT", "Tenant Admin", true, all(TENANT_MODULES, "rwc")]` in
  `mocks/fixtures/stubMe.ts`) carries the 11 tenant modules only, and still
  opens every Settings page through AC-1. Its `AdminUser.permissions` holds 39
  names: 33 from its 11 module rows plus the 6 derived grants. The
  `READ_ONLY_MODULES` filter in `stubMe.ts` no longer removes anything, so it is
  deleted and the Read Only Viewer uses `all(TENANT_MODULES, "r")`. No tenant
  fixture or tenant role in `mocks/fixtures/roles.ts` lists `ACCESS_MANAGEMENT`
  or `SYSTEM_CONFIGURATION`.
- **AC-8**: A new platform fixture, `auditor@careconnect.test`, role "Access
  Auditor" (`isSystem: false`, `ACTIVE`), holds `ACCESS_MANAGEMENT` read and
  write without configure, plus `SYSTEM_CONFIGURATION` read. It goes directly
  before the `null` Tenant Admin row (which must stay last, because row numbers
  drive the fixture ids and `stubSessionId`), and gets no stored role in
  `mocks/fixtures/roles.ts`, so its fixture matrix holds. The existing
  `access@careconnect.test` (Access Admin, spec 0007 AC-17) and
  `viewer@careconnect.test` rows stay as they are. Every line is marked
  `// STUB:`. It exists so the write without configure case can be seen and
  tested.
- **AC-9**: The platform session details page shows Terminate and the editable
  timeout card only to a caller holding `ACCESS_MANAGEMENT.configure`.
  `SESSIONS_WRITE` in `features/sessions/components/SessionDetailScreen.tsx`
  becomes `SESSIONS_CONFIGURE = "ACCESS_MANAGEMENT.configure"` and both `<Can>`
  wrappers use it. A caller with `read` or `write` but not `configure` (the AC-8
  fixture) sees no Terminate and the read only timeout card (spec 0008 AC-15).
  Permissions still hide, never disable.
- **AC-10**: Role writes keep needing `ACCESS_MANAGEMENT.configure` on both
  portals (`ROLES_CONFIGURE`, `/roles/new`, `/roles/edit`). On the tenant portal
  the built in Tenant Admin meets this through AC-1. No role code changes; a
  test pins it.
- **AC-11**: The mock roles and sessions handlers refuse a caller the real
  backend would refuse, with `403 PERMISSION_DENIED` "You don't have access to
  this." (`// ASSUMED:` the code for this case). The same rule on both prefixes:
  every `GET` on the roles and sessions groups (including `roles/modules` and
  `sessions/summary`) needs `ACCESS_MANAGEMENT.read`, and every `POST`, `PUT`,
  `PATCH` and `DELETE` (role create, edit, status, delete, assign; session
  terminate and timeout) needs `ACCESS_MANAGEMENT.configure`. Today the handlers
  check only the portal, so this is new on both prefixes. The check is one
  helper, `requirePermission(caller, permission)`, exported from
  `mocks/caller.ts`, returning the 403 response or null. Checks run in this
  order: 401 (no or bad token), 403 wrong portal (as today), 403 missing
  permission, then 404 and validation errors. The check reads the caller's
  permission list, so a handler never inspects the role itself.
- **AC-12**: `mockCaller` returns the caller's `permissions: Permission[]` as
  well. With `auth` mocked it comes from `stubAdminUser(email).permissions`;
  with `auth` real it comes from the signed in admin in Redux. Both run through
  `toAdminUser`, so mocks and the app apply the same rule.
- **AC-13**: Specs 0005 and 0008 each get one line under their status: "Amended
  by [0009](../0009-tenant-settings-access.md): on the tenant portal,
  `ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION` grants come from the built in
  Tenant Admin role." Spec 0008 also gets these replacements, with no other
  change to its text:
    - AC-11: "the caller holds `ACCESS_MANAGEMENT.write`" becomes "the caller
      holds `ACCESS_MANAGEMENT.configure`".
    - AC-13: "a caller with `ACCESS_MANAGEMENT.write`" becomes "a caller with
      `ACCESS_MANAGEMENT.configure`".
    - AC-15: "A caller without `ACCESS_MANAGEMENT.write`" becomes "A caller
      without `ACCESS_MANAGEMENT.configure`".
    - AC-18: `<Can permission="ACCESS_MANAGEMENT.write">` becomes
      `<Can permission="ACCESS_MANAGEMENT.configure">`, and the sentence "On the
      tenant portal these names come from the built in Tenant Admin role (spec
      0009)." is added.
- **AC-14**: All existing tests pass, and new tests cover AC-1 to AC-5, AC-9 and
  AC-11. These existing tests are expected to change:
  `features/permissions/types.test.ts` (11 tenant modules),
  `features/permissions/flatten.test.ts` (implied read),
  `features/permissions/routes.test.ts` (tenant rows of the every role by every
  route table), `mocks/fixtures/stubMe.test.ts` (tenant admin permissions, the
  new fixture row), `mocks/caller.test.ts` (the `permissions` field), and
  `mocks/handlers/roles.test.ts` (the 403 gates). New test files:
  `features/permissions/builtInRole.test.ts`, `mocks/handlers/sessions.test.ts`
  (the gates of AC-11) and
  `features/sessions/components/SessionDetailScreen.test.tsx` (AC-9). A failing
  test outside this list, such as `features/shell/nav.test.ts` or
  `AdminGuard.test.tsx`, is checked against these ACs before its expectation
  changes: if the new behaviour is right, update it and say why in the change;
  if not, the change leaked. `npx tsc --noEmit`, `yarn lint` and `yarn build`
  stay clean.

## Options considered

### Option 1: Derived grants in `toAdminUser`

Keep one permission vocabulary. When `/auth/me` says the caller holds the active
built in tenant role, add the `ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION`
names the rest of the app already checks.

**Pros**:

- One small, pure change at the single place `/auth/me` becomes an `AdminUser`.
  The route map, the sidebar, `<Can>`, the guard and every screen stay as they
  are.
- Sign in, page reload (`ApiProvider`) and the own role refresh
  (`useOwnRoleRefresh`) all go through `toAdminUser`, so the rule applies on
  every path with no extra wiring.

**Cons**:

- The names `ACCESS_MANAGEMENT.*` on a tenant no longer mean "a matrix row"; a
  reader must know they can be derived. A comment and the spec carry that.
- If the backend later adds real tenant modules for these pages, the derived
  grants need to be removed.

### Option 2: A role condition in the route map

Give `ROUTE_PERMISSIONS` a second access kind, for example
`{ builtInRole: true }`, and teach `resolveRouteAccess`, the nav builder and
`<Can>` about it.

**Pros**:

- Says exactly what the backend says, with no made up permission names.

**Cons**:

- Touches the guard, the nav, `can()`, `useCan`, `<Can>` and their tests, which
  spec 0003 shipped and tested. More surface, more places to get wrong.
- Screens that check `ROLES_CONFIGURE` would need a second, portal aware check.

### Option 3: Wait for the backend to send tenant modules

Leave the app as is and ask the backend to add `ACCESS_MANAGEMENT` and
`SYSTEM_CONFIGURATION` to tenant `/auth/me`.

**Pros**:

- No app change.

**Cons**:

- Contradicts the contract, which names the built in role as the rule. The
  tenant portal ships with no Settings until then.

## Decision

**Chosen option**: Option 1: Derived grants in `toAdminUser`

An active built in tenant role adds the access and configuration grants in
`toAdminUser`; write or configure implies read; platform session writes need
`configure`.

## Rationale

The bug is in translation, not in the guard. The backend speaks two dialects
(modules on the platform, the built in role on tenants), and `toAdminUser` is
already the one place that translates `/auth/me` into the app's vocabulary (spec
0005 AC-10). Translating the second dialect there keeps every consumer
unchanged, which matters because the guard, the nav and `<Can>` are shipped,
tested and `GA`. Option 2 is more literal but spreads one rule across six files
that are working today.

Failing closed is the safe default for an inactive or custom role: the backend
refuses those callers, so the app hides the pages rather than showing screens
that error. Making write or configure imply read follows the contract's own
words and stops a matrix row like `write: true, read: false` from hiding a page
the backend would serve.

Moving platform session writes to `configure` matches the contract ("Configure
to change") and the existing rule for role writes, so `ACCESS_MANAGEMENT.write`
now gates nothing on the access pages. That is fine: it still means what the
backend says, and a later screen can use it.

## Feature design

**Data model sketch**: no stored data changes. `AdminUser.permissions` gains the
derived names for one kind of caller. `Caller` in `mocks/caller.ts` gains
`permissions: Permission[]`.

**API surface**: no new endpoints. Existing roles and sessions endpoints on both
prefixes; the mocks gain the 403 of AC-11.

**Value sourcing**:

| Action                  | Value produced / displayed  | Source                                                                                |
| ----------------------- | --------------------------- | ------------------------------------------------------------------------------------- |
| Build the admin         | is built in tenant          | `me.portal`, `me.assignedRole.isSystem`, `me.assignedRole.status` from `GET /auth/me` |
| Build the admin         | derived grants              | the fixed list in AC-1, from `builtInTenantGrants(me)`                                |
| Build the admin         | module grants               | `me.permissions` through `flattenModuleAccess`, with AC-5                             |
| Route and nav access    | allow or deny               | unchanged `ROUTE_PERMISSIONS` over `AdminUser.permissions`                            |
| Session detail controls | show Terminate and the form | `ACCESS_MANAGEMENT.configure` in `AdminUser.permissions`                              |
| Mock handler gate       | 403 or pass                 | `Caller.permissions` from `mockCaller` (AC-12)                                        |
| Mock tenant admin       | module rows                 | `TENANT_MODULES` (the wire's 11)                                                      |

**Key invariants**:

- `toAdminUser` is still the only place that builds `AdminUser.permissions`.
  Nothing else adds derived grants.
- Derived grants need all three facts (tenant portal, `isSystem`, `ACTIVE`).
  Missing or unexpected values deny.
- `configure` never implies `write`, and neither implies the other module.
- A tenant has exactly one built in role (the contract's
  `LAST_SYSTEM_ROLE_HOLDER` error speaks of "the built in role"), so `isSystem`
  alone identifies the Tenant Admin. Matching on the role name or id is not
  needed. If the backend ever adds a second system role on tenants, this rule
  must be revisited.

**Security model**: the backend is the authority; these checks only hide what it
would refuse. Tenant: Settings pages and their API need the active built in
Tenant Admin role. Platform: reading access pages needs
`ACCESS_MANAGEMENT.read`; changing roles or sessions needs
`ACCESS_MANAGEMENT.configure`. `canManageAccess` is passed through from
`/auth/me` unchanged (no screen reads it today). On the tenant prefix the mocks
check the derived `ACCESS_MANAGEMENT` names while the backend checks the role
itself. The two agree only while AC-1 holds; a tenant `/auth/me` that carried
real `ACCESS_MANAGEMENT` rows on a custom role would pass the mock and fail the
backend. That case does not exist in the contract today (see Follow-up).

**Critical test scenarios**:

- Happy path: the stub Tenant Admin signs in with 11 tenant module rows and sees
  and opens every Settings page, verifies **AC-1**, **AC-3**, **AC-7**.
- Fail closed: the same fixture with `status: "INACTIVE"`, and a tenant custom
  role, get no derived grants and are sent home from `/settings/sessions`,
  verifies **AC-2**, **AC-4**.
- Implied read: a row `{ write: true, read: false }` yields `.read` and
  `.write`; `{ configure: true }` yields `.read` and `.configure` only, verifies
  **AC-5**.
- Platform write only: `auditor@careconnect.test` opens a session and sees no
  Terminate and the read only card; the mock refuses terminate with 403,
  verifies **AC-8**, **AC-9**, **AC-11**.
- Mock gate: a tenant custom role calling `GET /admin/tenant/sessions` gets 403,
  verifies **AC-11**, **AC-12**.

## Build plan

Tracer Bullet: the first task proves the whole thread (sign in, guard, sidebar,
a real page) for the built in Tenant Admin; the rest thicken it.

1. **Thin thread.** Add `features/permissions/builtInRole.ts` with
   `builtInTenantGrants` and its tests, append it in `toAdminUser`, cut
   `TENANT_MODULES` to the wire's 11 and update `types.test.ts` and the fixtures
   that counted 13. Proves: the stub Tenant Admin signs in and opens
   `/settings/sessions` with Settings in the sidebar. Satisfies **AC-1**,
   **AC-2**, **AC-3**, **AC-6**, **AC-7**.
2. **Implied read.** Update `flattenModuleAccess` and `flatten.test.ts`.
   Satisfies **AC-5**.
3. **Deny for custom tenant roles.** Add guard and nav tests for a tenant custom
   role and an inactive built in role. Satisfies **AC-2**, **AC-4**.
4. **Platform session writes.** Rename to `SESSIONS_CONFIGURE`, add the
   `auditor@careconnect.test` fixture before the `null` row, add the session
   detail tests, and add the role writes pin test. Satisfies **AC-8**, **AC-9**,
   **AC-10**.
5. **Mock gates.** Add `permissions` to `Caller` and the `requirePermission`
   helper in `mocks/caller.ts`, then the 403 checks in the roles and sessions
   handlers with `// ASSUMED:` on the code, and their tests. Satisfies
   **AC-11**, **AC-12**.
6. **Close out.** Add the "Amended by 0009" lines to specs 0005 and 0008, run
   the full suite, `tsc`, lint and build. Satisfies **AC-13**, **AC-14**.

## Consequences

**Positive**:

- The tenant portal gets its Settings group back against the real backend.
- The guard, the sidebar and `<Can>` keep one vocabulary and stay untouched.
- Mocks now refuse what the backend refuses, so a missing gate shows up in
  development, not in production.

**Negative / tradeoffs**:

- `ACCESS_MANAGEMENT.*` on a tenant is a derived name, not a matrix row, which a
  newcomer may not expect.
- On the tenant portal the own role lockout warning of spec 0007 can no longer
  fire: custom tenant roles never hold `ACCESS_MANAGEMENT`, and the built in
  role cannot be edited. It stays for the platform.
- If the backend adds tenant modules for these pages, this rule has to be
  removed and the fixtures changed again.

**Neutral**:

- `setPermissions` keeps taking a ready `Permission[]` and has no live caller
  today; anything that refreshes permissions from `/auth/me` must go through
  `toAdminUser`.
- `ACCESS_MANAGEMENT.write` no longer gates any control on the access pages.

## Follow-up

- [ ] Confirm the 403 error code for "not the built in Tenant Admin" and
      "missing configure" with the backend, then drop the `// ASSUMED:` marks.
- [ ] Ask the backend whether a tenant `/auth/me` will ever list
      `ACCESS_MANAGEMENT` or `SYSTEM_CONFIGURATION`; if so, revisit AC-1.
- [ ] Staff, notification and organisation settings have no tenant endpoints
      yet; their pages stay `ComingSoonPage` until they do.
