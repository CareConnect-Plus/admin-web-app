# 0009. Tenant settings access: decision record

Back to the build spec: [index.md](index.md).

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
