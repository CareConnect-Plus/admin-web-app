# features/permissions

Turns the signed in admin's permission list into what they can see. Governed by
[spec 0003](../../docs/specs/0003-permissions-route-guarding/index.md); the
module permission model comes from
[spec 0005](../../docs/specs/0005-domain-types-api-contracts/index.md).

## Files

- `types.ts`: `PERMISSIONS` (42 `<MODULE>.<level>` names, every module crossed
  with every level, derived), `Permission`, `PermissionCheck`. `read` is view
  access; `write` and `configure` are write actions.
- `modules.ts`: `PLATFORM_MODULES`, `TENANT_MODULES`, `MODULE_LABELS`,
  `ACCESS_LEVELS`. Tenant keys and the level meanings are `ASSUMED:`.
- `flatten.ts`: `flattenModuleAccess`, the `/auth/me` module matrix to
  `Permission[]`. An unknown module grants nothing (fail closed).
- `portals.ts`: `PORTAL_LABELS`, keyed by the wire `Portal` values.
- `can.ts`: `can(permissions, check)`, pure. `check` is one permission,
  `{ anyOf: [...] }` or `{ allOf: [...] }`; an empty list is false.
- `routes.ts`: `ROUTE_PERMISSIONS`,
  `resolveRouteAccess(pathname, permissions, portal)`,
  `resolvePostSignInPath(next, permissions, portal)`, and the sign in route
  helpers `signInPathFor(portal)` (`/platform/sign-in` or `/sign-in`) and
  `signInPathForRoute(pathname)` (picked from the entry's `portals`).
- `hooks/useCan.ts` and `components/Can.tsx`: check the signed in admin (false
  when signed out).
- `components/AdminGuard.tsx`: the client guard that `app/(admin)/layout.tsx`
  renders around every protected page.

## Conventions

- Hide, never disable: wrap write controls in `<Can permission="MODULE.level">`.
  `DisabledReason` is only for record state.
- Never gate a write control on a `.read` permission.
- A new protected page goes under `app/(admin)/` and needs a `ROUTE_PERMISSIONS`
  entry in the same change. The map fails closed: a page with no entry is
  denied, and `yarn dev` logs a `[permissions]` warning for it.
- `/` must stay open to every signed in admin (`"signed-in"`), so the deny
  redirect home can never loop.
- A page deeper than its section root that needs more than view access adds its
  own longer entry (the longest matching prefix wins, on whole segments).
- Renaming a section means updating `ROUTE_PERMISSIONS` in the same change.
- The guard is a convenience, not a security boundary; the API checks every
  call.
- Any sign out path other than the "Sign out" button must read the portal first,
  dispatch `logout`, and then call `router.replace(signInPathFor(portal))`
  itself, because the guard does not navigate on sign out (spec 0002 AC-16).
- There are two sign in routes, `/sign-in` (TENANT) and `/platform/sign-in`
  (PLATFORM). Neither is a `ROUTE_PERMISSIONS` section, and both are refused as
  a `next`.
- `SignInScreen` is the only place that navigates away from either sign in
  route; always send `next` through `resolvePostSignInPath`.
- Live changes come through the `setPermissions` reducer in
  `features/auth/reducer/authSlice.ts`.

## Trying roles locally

In mock mode the `/auth/me` fixture (`mocks/fixtures/stubMe.ts`, every line
`STUB:`) picks the role from the email: `platform@`, `clinical@`, `finance@`,
`kyc@`, `supervisors@`, `support@`, `readonly@` (all `@careconnect.test`); any
other email is Tenant Admin.

_Drafted by /sync from the introducing change, worth a quick human pass._
