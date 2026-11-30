# features/permissions

Turns the signed in admin's permission list into what they can see. Governed by
[spec 0003](../../docs/specs/0003-permissions-route-guarding/index.md).

## Files

- `types.ts`: `PERMISSIONS` (38 `area.action` names), `Permission`,
  `PermissionCheck`. Any action other than `view` is a write action.
- `catalog.ts`: `DEFAULT_ROLE_PERMISSIONS` for the 7 roles, and `ROLE_LABELS`.
  Both are assumed until product confirms them.
- `can.ts`: `can(permissions, check)`, pure. `check` is one permission or
  `{ anyOf: [...] }`; an empty `anyOf` is false.
- `routes.ts`: `ROUTE_PERMISSIONS`, `resolveRouteAccess(pathname, permissions)`,
  `resolvePostSignInPath(next, permissions)`.
- `hooks/useCan.ts` and `components/Can.tsx`: check the signed in admin (false
  when signed out).
- `components/AdminGuard.tsx`: the client guard that `app/(admin)/layout.tsx`
  renders around every protected page.

## Conventions

- Hide, never disable: wrap write controls in `<Can permission="area.action">`.
  `DisabledReason` is only for record state.
- Never gate a write control on a `.view` permission.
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
- Any sign out path other than the "Sign out" button must dispatch `logout` and
  then call `router.replace("/sign-in")` itself, because the guard does not
  navigate on sign out.
- `SignInScreen` is the only place that navigates away from `/sign-in`; always
  send `next` through `resolvePostSignInPath`.
- Live changes come through the `setPermissions` reducer in
  `features/auth/reducer/authSlice.ts`.

## Trying roles locally

The `STUB:` sign in picks the role from the email: `clinical@`, `finance@`,
`kyc@`, `supervisors@`, `support@`, `readonly@` (all `@careconnect.test`); any
other email is Super Admin.

_Drafted by /sync from the introducing change, worth a quick human pass._
