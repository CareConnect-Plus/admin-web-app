# 0003. Permissions and route guarding from a session permission list

**Date**: 2026-11-30
**Status**: Accepted

## Summary

This spec decides how the portal turns the signed in admin's permissions into what they can see. The admin carries a list of permission names such as `kyc.view` or `payroll.disburse`. One helper, one hook and one `<Can>` wrapper check that list, and anything the admin may not use is hidden, never greyed out. Every protected page sits under one route group whose layout runs a guard. That guard sends signed out visitors to sign in (and back again afterwards), and sends admins without access home with a short message. There is no API yet, so the sign in stub picks a role from the email you type and fills in that role's default permissions. The catalog and defaults are a draft, marked assumed, until product or feature 2 confirms them.

## Requirements

**User stories**:
- As an admin, I want to see only the pages and buttons my role allows so that the portal is not cluttered with things I cannot use.
- As an admin who opens a link to a page I may not use, I want to land somewhere sensible with a short explanation so that I am not left on a broken or empty page.
- As an admin who opens a deep link while signed out, I want to come back to that page after signing in so that links from alerts and emails still work.
- As a Super Admin, I want custom roles (feature 12) to work without code changes so that the permission model already fits role management.
- As the developer, I want to sign in as any of the 7 roles without an API so that I can build and check every screen for each role now.

**Acceptance criteria** (the contract):

*Catalog and session*
- **AC-1**: `features/permissions/types.ts` exports `PERMISSIONS`, a readonly array (`as const`) of exactly the 38 names in *Permission catalog* below, and `type Permission = (typeof PERMISSIONS)[number]`. Each name is `<area>.<action>`, and every action other than `view` is a write action.
- **AC-2**: `AdminUser` has a required `permissions: Permission[]`. `login` stores it with the user. A new `setPermissions(Permission[])` reducer replaces `user.permissions` (and does nothing when signed out). A new `selectPermissions` returns `user?.permissions ?? []`.
- **AC-3**: `features/permissions/catalog.ts` exports `DEFAULT_ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]>` exactly as in *Default role permissions* below. Super Admin holds every permission, and Read Only Viewer holds only names that end in `.view`.
- **AC-4**: The sign in stub chooses the role from the email (trimmed, ignoring case): `clinical@careconnect.test` is Clinical Manager, `finance@careconnect.test` is Finance Manager, `kyc@careconnect.test` is KYC Officer, `supervisors@careconnect.test` is Supervisor Manager, `support@careconnect.test` is Support Agent, `readonly@careconnect.test` is Read Only Viewer, and any other email is Super Admin. The dispatched user is `{ id: "stub-<role in lower case>", name: "Stub <role label>", email, role, permissions: [...DEFAULT_ROLE_PERMISSIONS[role]] }`. Every new line is marked `// STUB:`.

*Checking permissions*
- **AC-5**: `can(permissions, check)` in `features/permissions/can.ts` is a pure function. `check` is either one `Permission` (true when the list includes it) or `{ anyOf: Permission[] }` (true when the list includes at least one; an empty `anyOf` is false). `useCan(check)` returns the same answer for the signed in admin and false when signed out. `<Can permission={check} fallback?>` renders `children` when allowed, otherwise `fallback` (default `null`). Nothing in this feature renders a disabled control because of a permission.
- **AC-6**: `features/permissions/routes.ts` exports `ROUTE_PERMISSIONS` exactly as in *Route permission map* below and `resolveRouteAccess(pathname, permissions)`, which returns `"allow"`, `"deny"` or `"unmapped"`. It first normalises the path: anything from `?` or `#` on is dropped, a trailing `/` is removed (except for `/` itself), and the path is passed through `decodeURIComponent`, where a throw means `"deny"`. Matching is case sensitive (`/KYC` is unmapped). The longest matching path prefix wins, a prefix matches only on whole segments (`/kyc` matches `/kyc` and `/kyc/123`, never `/kycx`), and `/` matches only the home page itself.

*Route guard*
- **AC-7**: Every protected page lives under `app/(admin)/`, whose layout renders a client `AdminGuard`. The home page moves from `app/page.tsx` to `app/(admin)/page.tsx` with the same content (`git mv`, so no `app/page.tsx` is left behind to collide on `/`). `/sign-in` stays outside the group.
- **AC-8**: A signed out visit to any protected route calls `router.replace("/sign-in?next=<path and query, URL encoded>")`. The protected page never renders, not even for one frame (the guard renders `null` until it allows).
- **AC-9**: After a correct code, the admin goes (with `router.replace`) to `next` when it is safe and allowed, otherwise to `/`. `resolvePostSignInPath(next, permissions)` decides. `next` arrives already decoded from `useSearchParams`. It is rejected (giving `/`) when it is null or empty, does not start with `/`, starts with `//`, or contains a `\` or any control character (code below 32, or 127). Otherwise it is parsed with `new URL(next, "http://x")` and rejected unless `url.origin === "http://x"`, `url.pathname` is not `/sign-in` or under it (whole segment), and `resolveRouteAccess(url.pathname, permissions)` is `"allow"`. When accepted it returns `url.pathname + url.search + url.hash`, so the query is kept.
- **AC-10**: `SignInScreen` is the only place that navigates away from `/sign-in`. One effect keyed on `isAuthenticated` calls `router.replace(resolvePostSignInPath(next, permissions))` whenever the admin is signed in. That covers both a signed in visit to `/sign-in` (the form never shows; `SignInScreen` renders `null` while signed in) and the moment a correct code dispatches `login`. `useVerifyTotpController` no longer calls the router.
- **AC-11**: A signed in visit to a route that resolves to `"deny"` calls `router.replace("/")` and shows `notify.info("You do not have access to that page.")` (from `lib/notify.ts`). The page never renders. The toast shows once for each denied visit: the guard skips the toast when `lastDeniedPath` already equals this pathname, and clears `lastDeniedPath` whenever the decision is `"allow"` and on sign out, so a later denied visit to the same page toasts again. Under React Strict Mode a double effect is also absorbed by `notify`'s content based toast id.
- **AC-12**: A route that resolves to `"unmapped"` is treated exactly as AC-11, and in development the guard also logs `console.warn("[permissions] No ROUTE_PERMISSIONS entry for <pathname>. Access denied.")`, once per denied visit (deduplicated with the same `lastDeniedPath` check). A URL that matches no page at all never reaches the guard and gets the framework's 404.
- **AC-13**: `/` is open to every signed in admin, whatever their permissions (including an empty list), so a redirect home can never loop.
- **AC-14**: Pressing "Sign out" goes to plain `/sign-in` with no `next` (`SignOutButton` is unchanged: it dispatches `logout` then calls `router.replace("/sign-in")`). The guard keeps a `wasAuthenticated` ref, updated only inside its effect: when signed in, it sets the ref to true; when signed out and the ref is true, it sets the ref to false, clears `lastDeniedPath`, and returns without redirecting (rendering `null`); when signed out and the ref is false, it runs the AC-8 redirect. Whatever caused the sign out does the navigating.

*Live changes and read only*
- **AC-15**: Dispatching `setPermissions` updates every `useCan` and `<Can>` on screen at once, with no reload. If the current route now resolves to `"deny"`, the guard behaves as in AC-11.
- **AC-16**: For every role and every row of *Route permission map*, `resolveRouteAccess` returns `"allow"` exactly when the role's default permissions satisfy that row (so Read Only Viewer opens `/` and `/kyc` but is denied `/roles`, `/admins` and `/settings`). Every permission in `DEFAULT_ROLE_PERMISSIONS.READ_ONLY_VIEWER` ends in `.view`. That "only `view` is read" is a naming convention checked this way, not something the type system enforces.

*Placeholder to prove the thread*
- **AC-17**: `app/(admin)/kyc/page.tsx` is a placeholder server page with `metadata` title "KYC queue" and one `h1`, "KYC queue". Feature 7 replaces its body. Signed in as `kyc@` it opens, and signed in as `support@` it redirects home with the AC-11 toast.

## Decision

**Chosen option**: Option 1: Session permission list, client guard in a route group layout

The signed in admin carries a list of `area.action` permissions, one pure `can()` check backs a hook and a `<Can>` wrapper, and one client `AdminGuard` in `app/(admin)/layout.tsx` enforces a fail closed route map. The real gate stays on the API.

## Rationale

Context, options and reasoning: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (client side only, no persistence):

| Shape | Fields | Where it lives |
|---|---|---|
| `PERMISSIONS` / `Permission` | readonly tuple of the 38 names below; `Permission` is its element type | `features/permissions/types.ts` (moves to feature 2's shared types later) |
| `PermissionCheck` | `Permission \| { anyOf: readonly Permission[] }` | `features/permissions/types.ts` |
| `AdminUser` (change) | adds `permissions: Permission[]`, required | `features/auth/types.ts` |
| `AuthState` (change) | unchanged fields; new `setPermissions` reducer and `selectPermissions` selector | `features/auth/reducer/authSlice.ts` |
| `DEFAULT_ROLE_PERMISSIONS` | `Record<AdminRole, readonly Permission[]>`; used only by the sign in stub, and later by role management as a starting point | `features/permissions/catalog.ts` |
| `ROUTE_PERMISSIONS` | readonly array of `{ path: string; access: "signed-in" \| { anyOf: readonly Permission[] } }` | `features/permissions/routes.ts` |
| `RouteAccess` | `"allow" \| "deny" \| "unmapped"` | `features/permissions/routes.ts` |

**Permission catalog** (assumed, 38 names):

| Area | Permissions |
|---|---|
| KYC | `kyc.view`, `kyc.decide` |
| Users | `users.view`, `users.freeze`, `users.deactivate` |
| Roles | `roles.view`, `roles.manage` |
| Admin accounts | `admins.view`, `admins.manage` |
| Supervisors | `supervisors.view`, `supervisors.manage` |
| Intake | `intake.view`, `intake.decide` |
| Subscription plans | `plans.view`, `plans.manage` |
| Visits (map, visit record) | `visits.view` |
| Incidents | `incidents.view`, `incidents.manage` |
| eMAR | `emar.view` |
| Carer matching | `matching.view`, `matching.manage` |
| Safe ranges and devices | `devices.view`, `devices.manage` |
| Finance overview and wallets | `finance.view` |
| Payroll | `payroll.view`, `payroll.disburse` |
| FX rates | `fx.view`, `fx.manage` |
| Payment gateways | `gateways.view`, `gateways.manage` |
| Audit log | `audit.view` |
| Compliance reports | `reports.view`, `reports.generate` |
| Analytics | `analytics.view` |
| Support tickets | `tickets.view`, `tickets.manage` |
| System configuration | `config.view`, `config.manage` |

**Default role permissions** (assumed):

| Role | Default permissions |
|---|---|
| `SUPER_ADMIN` | all 38 (`[...PERMISSIONS]`) |
| `CLINICAL_MANAGER` | `intake.view`, `intake.decide`, `visits.view`, `incidents.view`, `incidents.manage`, `emar.view`, `matching.view`, `matching.manage`, `devices.view`, `devices.manage`, `users.view`, `reports.view`, `analytics.view` |
| `FINANCE_MANAGER` | `finance.view`, `payroll.view`, `payroll.disburse`, `fx.view`, `fx.manage`, `gateways.view`, `gateways.manage`, `plans.view`, `reports.view`, `reports.generate`, `analytics.view`, `users.view` |
| `KYC_OFFICER` | `kyc.view`, `kyc.decide`, `users.view` |
| `SUPERVISOR_MANAGER` | `supervisors.view`, `supervisors.manage`, `users.view`, `visits.view` |
| `SUPPORT_AGENT` | `tickets.view`, `tickets.manage`, `users.view` |
| `READ_ONLY_VIEWER` | every `.view` name except `roles.view`, `admins.view`, `config.view` |

**Route permission map** (paths are the planned section roots; feature 6 or a screen's feature may rename a path, and must update this map in the same change):

| Path | Access |
|---|---|
| `/` | `"signed-in"` |
| `/kyc` | `kyc.view` |
| `/users` | `users.view` |
| `/roles` | `roles.view` |
| `/admins` | `admins.view` |
| `/supervisors` | `supervisors.view` |
| `/intake` | `intake.view` |
| `/plans` | `plans.view` |
| `/visits` | `visits.view` |
| `/incidents` | `incidents.view` |
| `/emar` | `emar.view` |
| `/matching` | `matching.view` |
| `/devices` | `devices.view` |
| `/finance` | `finance.view` |
| `/payroll` | `payroll.view` |
| `/fx` | `fx.view` |
| `/gateways` | `gateways.view` |
| `/audit` | `audit.view` |
| `/reports` | `reports.view` |
| `/analytics` | `analytics.view` |
| `/tickets` | `tickets.view` |
| `/settings` | `config.view` |

A single permission in this table means `{ anyOf: [that permission] }`. A page deeper than its section root that needs more than view access (for example a payroll disbursement page) adds its own longer entry.

**State transitions** (what `AdminGuard` does on each render, given `isAuthenticated`, `permissions` and `pathname`):

```
signed out, wasAuthenticated false --------------> replace("/sign-in?next=..."), render null
signed out, wasAuthenticated true ---------------> wasAuthenticated = false, clear lastDeniedPath,
                                                   render null, no redirect (AC-14)
signed in, access "allow" -----------------------> wasAuthenticated = true, clear lastDeniedPath,
                                                   render children
signed in, access "deny" or "unmapped" ----------> wasAuthenticated = true, replace("/"),
                                                   toast + dev warning unless lastDeniedPath
                                                   equals pathname, then set it; render null
permissions change (setPermissions) -------------> same rules again for the current pathname
```

On `/sign-in` (in `SignInScreen`, the only redirect owner there):

```
signed in on arrival or after a correct code ----> render null,
                                                   replace(resolvePostSignInPath(next, permissions))
```

**Code shape**:
- `features/permissions/types.ts`: `PERMISSIONS`, `Permission`, `PermissionCheck`.
- `features/permissions/catalog.ts`: `DEFAULT_ROLE_PERMISSIONS`, plus `ROLE_LABELS: Record<AdminRole, string>` ("Super Admin", "Clinical Manager", "Finance Manager", "KYC Officer", "Supervisor Manager", "Support Agent", "Read Only Viewer") for the stub names and feature 6's header.
- `features/permissions/can.ts`: `can(permissions: readonly Permission[], check: PermissionCheck): boolean`. Pure, no React.
- `features/permissions/routes.ts`: `ROUTE_PERMISSIONS`, `resolveRouteAccess(pathname, permissions): RouteAccess` (normalising as in AC-6), and `resolvePostSignInPath(next: string | null, permissions): string` (the AC-9 rules, returning `url.pathname + url.search + url.hash` when accepted, else `"/"`).
- `features/permissions/hooks/useCan.ts` (client): reads `selectPermissions` and `selectIsAuthenticated`, returns `isAuthenticated && can(permissions, check)`.
- `features/permissions/components/Can.tsx` (client): `<Can permission fallback children>`.
- `features/permissions/components/AdminGuard.tsx` (client): reads auth state and `usePathname()`. It computes the decision during render and returns `children` only when signed in and `"allow"`; redirects, the toast and the ref updates run in one `useEffect` keyed on `[isAuthenticated, pathname, permissions]`, following *State transitions* above exactly. It keeps a `wasAuthenticated` ref (AC-14) and a `lastDeniedPath` ref (AC-11, AC-12). It builds `next` from `pathname` plus `window.location.search` inside the effect, which avoids `useSearchParams` and a Suspense boundary in the layout. The toast is `notify.info(ACCESS_DENIED_MESSAGE)`.
- `app/(admin)/layout.tsx` (server component): `return <AdminGuard>{children}</AdminGuard>`. Feature 6 adds the shell around it.
- `app/sign-in/page.tsx` (change): wraps `SignInScreen` in `<Suspense>`, because `SignInScreen` now calls `useSearchParams()` to read `next`.
- `features/auth/components/SignInScreen.tsx` (change): reads `next` with `useSearchParams().get("next")`, reads `isAuthenticated` and `selectPermissions`, renders `null` while signed in, and owns the single redirect effect from AC-10.
- `features/auth/hooks/useVerifyTotpController.ts` (change): builds the user from the `STUB:` email to role table and dispatches `login`. It drops `useRouter` and the `router.replace("/")` call, because `SignInScreen` now navigates. Its options stay `{ email }`, so `TotpForm` is unchanged.

**API surface**: none built in this feature. For the record, the contract this UI assumes (to agree in feature 2, wire in feature 3):

| Endpoint (assumed) | Method | Key inputs | Key outputs | Auth | Key errors the UI expects |
|---|---|---|---|---|---|
| verify TOTP (from spec 0002) | POST | challenge id, `code` | `AdminUser` including `permissions: Permission[]` | challenge | as in spec 0002 |
| current session | GET | none | `AdminUser` including `permissions` | session | 401 signed out |
| any protected call | any | any | any | session | 401 sends to sign in · 403 shows access denied (feature 3) |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Correct code (stub) | `role` | `STUB:` email to role table in `useVerifyTotpController` (AC-4) |
| Correct code (stub) | `permissions` | `DEFAULT_ROLE_PERMISSIONS[role]`; later the API response |
| Correct code (stub) | `id`, `name` | `"stub-" + role.toLowerCase()`, `"Stub " + ROLE_LABELS[role]` |
| Correct code, or signed in visit to `/sign-in` | landing route | `resolvePostSignInPath(next, selectPermissions(state))` in `SignInScreen`'s effect, where `next` is `useSearchParams().get("next")` (already decoded) |
| Any `useCan` / `<Can>` | allowed or not | `can(selectPermissions(state), check)`, false when signed out |
| Guard render | access decision | `resolveRouteAccess(usePathname(), selectPermissions(state))` and `selectIsAuthenticated` |
| Guard redirect to sign in | `next` value | `pathname + window.location.search`, encoded with `encodeURIComponent` |
| Guard deny | toast text | the fixed string "You do not have access to that page." (constant `ACCESS_DENIED_MESSAGE` in `AdminGuard.tsx`) |
| Guard deny | toast tone and call | `notify.info(...)` from `lib/notify.ts` (closes after 5 seconds, announced politely) |
| Guard deny | whether to toast this time | `lastDeniedPath` ref compared with `pathname`, cleared on allow and on sign out |
| Unmapped warning | whether to warn | `process.env.NODE_ENV === "development"` |
| Permission change | new list | `setPermissions` payload (dev: Redux DevTools; later feature 3 or 11) |

**Key invariants**:
- Permissions hide, they never disable. A control the admin may not use is not rendered. `DisabledReason` is only for record state (as `docs/design.md` already says).
- The client guard is a convenience, not a security boundary. Every API call is checked again on the server.
- The route map fails closed: a page under `app/(admin)/` with no entry is denied.
- `/` is always allowed for a signed in admin, so the deny redirect can never loop.
- No permission ending in `.view` ever gates a write control, and Read Only Viewer's default set holds only `.view` names.
- Nothing about the session or permissions is written to `localStorage`, `sessionStorage` or a readable cookie.
- `next` only ever leads to an internal path the new admin may open.
- Every stub line sits in `useVerifyTotpController`'s `onSubmit` (and its email to role table) and is marked `// STUB:`.

**Security model**:
- The real gate is the API. This layer only decides what the admin sees. A tampered client can show itself any page, but the backend must refuse its calls.
- In this build the session is a Redux flag, and anyone can sign in as any role through the stub. That is acceptable only because there is no backend or real data yet. Do not point a real backend at a deploy of this build.
- The `next` parameter is an open redirect risk (a link that sends someone to another site after sign in). It is closed by AC-9: internal paths only, no protocol relative `//` or `/\`, no loop back to `/sign-in`, and the admin must be allowed to open it.
- Admins reach health and payment data, so permission changes and denied API calls must be audit logged on the server (FRD F-AD-17). That is backend work and recorded in Follow-up.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: signed out, open `/kyc?tab=pending`, sign in as `kyc@careconnect.test`, and you land on `/kyc?tab=pending`, verifies **AC-4**, **AC-8**, **AC-9**, **AC-17**
- Failure case: sign in as `support@careconnect.test` with `next=/kyc`, and you land on `/` instead; then open `/kyc` and you are sent home with one "You do not have access to that page." toast, verifies **AC-9**, **AC-11**, **AC-17**
- Failure case: `next=//evil.example`, `next=/\evil.example`, `next=https://evil.example`, `next=/sign-in` and `next=/kyc/` with a `%` that fails to decode all land on `/`, verifies **AC-6**, **AC-9**
- Failure case: as `support@`, open `/kyc` (toast), go home, open `/kyc` again, and the toast shows a second time, verifies **AC-11**
- Failure case: add `app/(admin)/scratch/page.tsx` with no map entry and it denies with the development warning, verifies **AC-12**
- Auth/permission: signed in as Super Admin on `/kyc`, dispatch `setPermissions([])` in Redux DevTools, and you are sent home with the toast while `/` still renders, verifies **AC-13**, **AC-15**
- Auth/permission: as `readonly@careconnect.test`, `can(perms, "kyc.decide")` is false and every held permission ends in `.view`, verifies **AC-3**, **AC-16**
- Sign out from `/kyc` lands on `/sign-in` with no `next`, verifies **AC-14**

## Build plan

The build approach is Tracer Bullet. First one thin thread runs through every layer this feature touches (types, the session, the guard, a real protected page, and the sign in return trip) with two roles. Then it thickens with the full catalog, the deny rules, and live changes.

**Files this feature creates or changes** (and no others):
- `features/permissions/types.ts` (new)
- `features/permissions/catalog.ts` (new)
- `features/permissions/can.ts` (new)
- `features/permissions/routes.ts` (new)
- `features/permissions/hooks/useCan.ts` (new, client)
- `features/permissions/components/Can.tsx` (new, client)
- `features/permissions/components/AdminGuard.tsx` (new, client)
- `features/auth/types.ts` (change): `permissions` on `AdminUser`
- `features/auth/reducer/authSlice.ts` (change): `setPermissions`, `selectPermissions`
- `features/auth/hooks/useVerifyTotpController.ts` (change): `STUB:` role table, no router
- `features/auth/components/SignInScreen.tsx` (change): reads `next`, owns the only redirect off `/sign-in`
- `app/sign-in/page.tsx` (change): `<Suspense>` around `SignInScreen`
- `app/page.tsx` (`git mv` to `app/(admin)/page.tsx`, same content)
- `app/(admin)/layout.tsx` (new)
- `app/(admin)/kyc/page.tsx` (new placeholder)

**Tasks**:
1. Thin thread: `types.ts` with the full `PERMISSIONS` tuple, `can.ts`, `permissions` on `AdminUser`, `selectPermissions`; `catalog.ts` with `ROLE_LABELS` and only the `SUPER_ADMIN` and `KYC_OFFICER` defaults filled (others empty for now); `routes.ts` with `/` and `/kyc` and `resolveRouteAccess`; `AdminGuard` handling signed out (redirect with `next`) and allow; `app/(admin)/layout.tsx`; move home into the group; the `/kyc` placeholder; the `STUB:` role table with `kyc@` only; the router call moved out of the TOTP controller and into `SignInScreen`'s single redirect effect using `resolvePostSignInPath` (with `<Suspense>`). Prove: signed out on `/kyc`, sign in as `kyc@`, land back on `/kyc`, satisfies **AC-1**, **AC-2**, **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-9**, **AC-17**
2. Full catalog: every row of *Default role permissions*, every row of *Route permission map*, and the whole `STUB:` email to role table, satisfies **AC-3**, **AC-4**, **AC-6**, **AC-16**
3. Deny path: `"deny"` and `"unmapped"` redirect home with the once only `info` toast and the development warning; `/` always allowed; the `wasAuthenticated` rule so sign out goes to plain `/sign-in`, satisfies **AC-11**, **AC-12**, **AC-13**, **AC-14**
4. `next` hardening and the signed in visit to `/sign-in`: all AC-9 rules in `resolvePostSignInPath` and the AC-6 path normalisation in `resolveRouteAccess`; `SignInScreen` renders `null` while signed in, satisfies **AC-6**, **AC-9**, **AC-10**
5. Hiding tools and live changes: `useCan`, `<Can>`, the `setPermissions` reducer; check in Redux DevTools that a change updates on screen controls and kicks you off a page you lost, satisfies **AC-2**, **AC-5**, **AC-15**
6. Pass: sign in as each of the 7 stub emails and open `/` and `/kyc`; run every scenario in *Critical test scenarios*; keyboard check that the toast is announced and focus lands sensibly after each redirect; `yarn lint` and `yarn build`, satisfies **AC-8** to **AC-17**

## Consequences

**Positive**:
- Every later screen gets permission checks for free: put the page under `app/(admin)/`, add one map row, and wrap write controls in `<Can>`.
- Custom roles (feature 12) and permission changes (feature 11) need no change to the checking code, only a new source for the list.
- You can build and check every screen as any of the 7 roles today.
- Fail closed routing means a forgotten map entry shows up at once in development, rather than shipping a page open to every role.

**Negative / tradeoffs**:
- The client guard renders nothing until it decides. That is instant with Redux, but once the session comes from the API (feature 3) there will be a short blank or loading moment to design for.
- Refresh still signs you out (unchanged from spec 0002), so the `next` return trip is how you get back to a page during development.
- Two lists must stay in step with the pages: the route map and the catalog. A renamed section needs a map edit in the same change.
- The catalog and role defaults are a draft. If product's matrix differs, the defaults and some `<Can>` checks will change, though the mechanism will not.
- The server never sees the session yet, so `proxy.ts` and server side `forbidden()` can't be used. Protected pages must stay client guarded until feature 11 brings the cookie.

**Neutral**:
- `Permission` and `PERMISSIONS` live in `features/permissions/` until feature 2 moves the shared domain types, the same arrangement as `AdminRole` today.
- The home page moves into a route group. The URL does not change.
- This changes one detail of spec 0002's AC-11: the code controller no longer calls `router.replace("/")`; `SignInScreen` navigates instead, still with `replace`, so Back still does not return to the code step.
- `ROLE_LABELS` is new and feature 6's header will reuse it.
- `app/template.tsx` fades every route change in over 0.75 seconds, so a deny redirect home fades in too. That is accepted and left unchanged here.
- A URL that matches no page shows the framework's default 404, outside the guard, so a signed out visitor can tell which sections exist. That is accepted, because the section names are not secret.

## Follow-up

- [ ] Product: confirm or correct the permission catalog and the default role permissions (both assumed here), especially Read Only Viewer's access to `audit.view`, and whether Support Agent may freeze accounts.
- [ ] Feature 2: move `PERMISSIONS`, `Permission` and `PermissionCheck` into the shared domain types, and agree with the backend that the session response carries `permissions`.
- [ ] Feature 3: map an API 403 to the access denied state, and a 401 to `logout` plus the AC-8 redirect (scope done items for feature 4 that wait on the client).
- [ ] Feature 11: on a role or permission change event, refetch the session and dispatch `setPermissions`, then show "Your role permissions have been updated."; when the httpOnly cookie exists, consider adding a `proxy.ts` check for signed out requests.
- [ ] Feature 6: build the sidebar from `ROUTE_PERMISSIONS` and `can()` so nav and routes can never disagree; reuse `ROLE_LABELS` in the header; check "nav items outside the role are hidden" there; add a branded `app/not-found.tsx`.
- [ ] Features 3 and 11: every sign out path other than the button (a 401, idle timeout, the 4 hour cap, a session ended elsewhere) must dispatch `logout` and then call `router.replace("/sign-in")` itself, because the guard deliberately does not navigate on a sign out (AC-14).
- [ ] Backend: audit log every permission change and every denied API call (FRD F-AD-17).
- [ ] `/sync`: record in `AGENTS.md` that protected pages go under `app/(admin)/`, need a `ROUTE_PERMISSIONS` entry, and wrap write controls in `<Can>`.
