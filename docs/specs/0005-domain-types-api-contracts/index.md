# 0005. Domain types generated from the admin API contract

**Date**: 2026-12-07
**Status**: Accepted

Amended by [0009](../0009-tenant-settings-access/index.md): on the tenant portal,
`ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION` grants come from the built in
Tenant Admin role.

## Summary

This spec decides how the portal gets its data types. The backend already publishes an OpenAPI document (a machine readable description of every endpoint). We save a copy of it in the repo, generate raw TypeScript types from it, and build the types the app actually uses on top of them, so a backend rename breaks the build instead of a screen. Only endpoints the backend has properly typed get shared types now: auth, roles, admins and invites, sessions, and tenants. The permission model also moves to the API's shape (module plus read, write or configure), which replaces the 38 hand made names and 7 fixed roles from spec 0003.

## Requirements

**User stories**:
- As the developer, I want one generated copy of the backend contract so that a backend change shows up as a reviewable diff, not a runtime surprise.
- As the developer, I want domain types with real required fields and status unions so that screens do not fill up with undefined checks and every status switch is checked by the compiler.
- As the developer, I want the signed in admin's permissions in the exact shape `/auth/me` returns so that the real sign in can replace the stub without touching `can()`, `<Can>`, the guard, or the nav.
- As the developer, I want every field limit in one place so that each form and its validation use the same numbers as the backend.
- As an admin, I want to see the pages my role's modules allow, whatever custom role I hold, so that roles created in Role Management just work.

**Acceptance criteria** (the contract):

*Contract snapshot and generation*
- **AC-1**: `openapi-typescript` (v7) is a dev dependency. `lib/api/openapi.json` is a committed snapshot of the dev server's document. `yarn api:pull` runs `node scripts/pull-openapi.mjs`, which uses Node's built in `fetch` with a 30 second timeout to read `${OPENAPI_URL}/v3/api-docs` (default `https://srv592791.hstgr.cloud/careconnect/dev/connect-admin-service`), and writes the response with `JSON.stringify(doc, null, 2)` plus a trailing newline (no sorting), so diffs are line by line. Any failure (network, TLS, timeout, non 200 status, invalid JSON) prints the reason, exits with code 1, and leaves the old snapshot untouched. The first snapshot is committed through `yarn api:pull`. `yarn api:types` runs exactly `openapi-typescript lib/api/openapi.json -o lib/api/openapi.d.ts` (no extra flags), reading the snapshot only, never the network. Running it on an unchanged snapshot leaves no git diff. A new `.prettierignore` lists both `lib/api/openapi.json` and `lib/api/openapi.d.ts`, and `lib/api/openapi.d.ts` is added to the `globalIgnores` list in `eslint.config.mjs`.
- **AC-2**: `lib/api/types.ts` exports `Schema<Name>` (the generated `components["schemas"][Name]`) and two helpers, with these exact constraints:
  - `Domain<T, Nullable extends keyof T = never, Overrides extends { [K in keyof Overrides]: K extends keyof T ? unknown : never } = {}>`, for **responses**. Every key of `T` that is not in `Overrides` becomes present (`-?`). Keys in `Nullable` become `NonNullable<T[K]> | null`, and all other keys become `NonNullable<T[K]>`. Then it is intersected with `Overrides`, which replace their keys verbatim, keeping the override's own optionality (`devCode?: string | null` stays optional). A key in both `Nullable` and `Overrides` is a compile error.
  - `Input<T, Overrides>`, for **request bodies**. It keeps the wire's own required and optional split, and `Overrides` replace keys verbatim under the same "must exist on `T`" constraint.
  - Both are **shallow**: a nested object or array element keeps its wire type unless it is overridden, so the catalog overrides every nested field.
  - Type tests in `lib/api/types.test.ts` (`expectTypeOf` plus `// @ts-expect-error`) prove each rule: required, nullable, verbatim override, optional override, unknown key fails, and overlap fails.
- **AC-3**: `lib/api/types.ts` also exports the shared primitives in *Shared primitives* below: `Portal`, `IsoDateTime`, `IsoDate`, the id aliases, `Page<T>`, `ApiError`, and `KNOWN_ERROR_CODES`. `ApiError` is built with `Domain` from the wire `ApiError` schema. `Page<T>` is the one hand written generic, because the wire only has concrete pages (`PageRoleCard`, `PageSessionRow`). A type test checks that `Page<RoleCard>` and `Page<SessionRow>` have the same keys as those wire schemas.

*Domain types*
- **AC-4**: Each status in *Status unions* below is exported as a readonly `as const` array plus its union type (for example `SESSION_STATUSES` and `SessionStatus`), from the file listed. Every value marked assumed in that table has a `// ASSUMED:` comment on its line.
- **AC-5**: `humanizeEnum(value: string)` in `lib/format.ts` turns an enum value into a sentence case label (`"LOGGED_OUT"` to `"Logged out"`, `"MFA_REQUIRED"` to `"Mfa required"`). The rules, in order: lowercase the whole value, turn each run of `_` or spaces into one space, trim, then capitalise the first letter. So `"logged_out"` and `"LOGGED__OUT"` both give `"Logged out"`, and `""` gives `""`. It never throws on any string, so a status value the backend adds later still renders as a readable neutral label. Tests go in `lib/format.test.ts`.
- **AC-6**: Every type in *Domain type catalog* below exists in the file listed. Response types are built with `Domain<Schema<"...">, ...>`, and the `...Input` rows with `Input<Schema<"...">, ...>`, using the nullable keys and overrides given there. No type for these endpoints is written as a free standing object type. For each response type, a type test asserts that its `keyof` equals the wire schema's `keyof`, so a field the backend removes or renames breaks `yarn test` even when no override names it.
- **AC-7**: There is no shared type for the endpoints whose responses are untyped maps (KYC, certificates, competencies, shifts, care plans, command center) or for FRD areas with no endpoint yet. Those features define their own types. The request bodies of those endpoints contribute only their limits to `LIMITS` (AC-14).

*Permissions and the signed in admin*
- **AC-8**: `features/permissions/modules.ts` exports `PLATFORM_MODULES` (the 6 real keys) and `TENANT_MODULES` (the 10 keys in *Module catalog*, all `// ASSUMED:` except `CARE_STAFF`), `type ModuleKey`, `MODULE_LABELS: Record<ModuleKey, string>`, `ACCESS_LEVELS = ["read", "write", "configure"] as const` and `type AccessLevel`. Its doc comment records the meaning of each level from *Access levels* and marks it `ASSUMED:`. In `features/permissions/types.ts`, `type Permission = `${ModuleKey}.${AccessLevel}``, and `PERMISSIONS` becomes every unique module (14) crossed with every level (3), 42 names, derived, not hand listed. `PermissionCheck`, `can()`, `useCan`, and `<Can>` keep their current signatures. `TRAINING_COMPETENCY` is in the catalog on purpose but guards no route yet (its sidebar section has no pages).
- **AC-9**: `flattenModuleAccess(access: readonly ModuleAccess[]): Permission[]` in `features/permissions/flatten.ts` returns `<module>.<level>` for each flag that is `true`, in API order, with no duplicates. `ModuleAccess.module` stays a `string`, so unknown keys can arrive. An entry whose `module` is not a known `ModuleKey` is dropped (fail closed: an unknown module grants nothing). Whenever `process.env.NODE_ENV !== "production"`, it logs `console.warn("[permissions] Unknown module <KEY> from the API. Ignored.")` once per key, tracked in a module level `Set`. The file also exports `resetUnknownModuleWarnings()`, which tests call in `beforeEach`.
- **AC-10**: `AdminUser` in `features/auth/types.ts` becomes `{ id: UserId; email: string; fullName: string; portal: Portal; tenantSlug: string | null; organisationName: string; sessionId: SessionId; role: AssignedRole; permissions: Permission[]; canManageAccess: boolean }`. `toAdminUser(me: Me): AdminUser` in `features/auth/toAdminUser.ts` is the only way to build one: `role` comes from `me.assignedRole`, `permissions` from `flattenModuleAccess(me.permissions)`. The legacy `me.role` string is not stored. The auth slice keeps storing an `AdminUser` (its `login` payload and selectors change type only), and `setPermissions` still takes `Permission[]`. `name` is renamed to `fullName` in the account menu, home welcome, shell header, and their tests, which show `role.name` where they showed the role label. `features/permissions/catalog.ts` and `catalog.test.ts` are deleted along with `AdminRole`, `ROLE_LABELS`, and `DEFAULT_ROLE_PERMISSIONS`. `PORTAL_LABELS` moves to `features/permissions/portals.ts`.
- **AC-11**: `AdminPortal` is replaced by `Portal` (`"PLATFORM" | "TENANT"`, the wire values, imported from `@/lib/api/types`) everywhere: `ROUTE_PERMISSIONS`, `NAV_CONFIG` keys, `PORTAL_LABELS`, `selectPortal`, and their tests. Check: `grep -rnE "[\"'](platform|tenant)[\"']" app features components` returns nothing.
- **AC-12**: `ROUTE_PERMISSIONS` matches *Route permission map* below. Each section needs its module's `read`, and the portals are unchanged from spec 0004. `/settings/sessions` gets its own entry (`ACCESS_MANAGEMENT.read`), so it no longer inherits `/settings`. The rest of `resolveRouteAccess`, `resolvePostSignInPath`, and the guard behave exactly as in specs 0003 and 0004, and the existing test that every nav `href` has a route entry still passes.
- **AC-13**: The sign in stub builds the admin by passing a fixture `Me` to `toAdminUser`, so the real `/auth/me` path is exercised from day one. The fixtures and their email lookup move out of `useVerifyTotpController.ts` into `features/auth/stubMe.ts`, every line marked `// STUB:`, following *Stub fixture roles* below. The same emails as today pick the role, `platform@careconnect.test` is the real Platform Owner shape, and any other email is a Tenant Admin with every tenant module at every level. The file exports `stubMe(email): Me` and `stubAdminUser(email): AdminUser`. The controller calls `stubAdminUser`, and the nav, guard, and `<Can>` tests use it in place of the deleted `DEFAULT_ROLE_PERMISSIONS`.

*Field limits*
- **AC-14**: `lib/limits.ts` exports `LIMITS` as a nested `as const` object exactly as in *Field limits* below (`LIMITS.shift.cancelReason` is `500`, and `LIMITS.session.idleTimeoutMinutes` is `{ min: 5, max: 720 }`). `lib/limits.test.ts` holds a `LIMIT_SOURCES` map from each numeric limit's dotted path to `[schemaName, fieldName]` (the *Wire source* column), and asserts that `components.schemas[schemaName].properties[fieldName].maxLength` in `lib/api/openapi.json` equals the value. `session.idleTimeoutMinutes` has no machine readable bound in the snapshot (only a field description), so it is asserted as a literal and flagged in Follow-up.

*Nothing regresses*
- **AC-15**: `yarn lint`, `yarn test`, `yarn build`, and `tsc --noEmit` pass. The guard, nav, `<Can>`, sign in, sign out, and account menu tests are updated to the new names and still cover the same behaviour. `grep -rn "ASSUMED:"` lists every assumption this spec makes in code.

## Decision

**Chosen option**: Option 1: Generate wire types, then narrow them into hand named domain types.

Commit a snapshot of the backend's OpenAPI document, generate raw types from it with `openapi-typescript`, and build every domain type from those generated types through one `Domain<>` helper. Permissions flatten the API's module matrix into `<MODULE>.<level>` names, so the existing permission checks keep working.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

### Shared primitives (`lib/api/types.ts`)

| Export | Definition | Notes |
| --- | --- | --- |
| `Schema<N>` | `components["schemas"][N]` | from `lib/api/openapi.d.ts` |
| `Domain<T, Nullable, Overrides>` | see AC-2 | the bridge from wire to domain for responses |
| `Input<T, Overrides>` | see AC-2 | the bridge for request bodies; keeps the wire's required list |
| `Portal` | `"PLATFORM" \| "TENANT"` | doc enum, confirmed |
| `IsoDateTime`, `IsoDate` | `string` aliases | formatted only at display, through `lib/format.ts` |
| `UserId`, `RoleId`, `InviteId`, `TenantId` | `string` aliases | UUIDs on the wire |
| `SessionId` | `string` alias | not a UUID (`SES-C30C663C`) |
| `Page<T>` | `{ items: T[]; page: number; size: number; totalItems: number; totalPages: number }` | whether `page` starts at 0 or 1 is unconfirmed (Follow-up) |
| `ApiError` | `Domain<Schema<"ApiError">, never, { details?: Record<string, unknown> }>` | `error` stays an open string: codes grow, and callers match a few, never switch over all |
| `KNOWN_ERROR_CODES` | `["UNAUTHORIZED", "PERMISSION_DENIED", "INVALID_CODE"] as const` | seen in the doc and on the live server; feature 3 adds the rest as it meets them |

Wire facts behind the shape (from the live responses you pasted): the server always sends every key, and empty values come as `null`, never missing. So the domain types make every key present, and conditional fields are `T | null`.

### Status unions

| Union (const array) | Values | Source | File |
| --- | --- | --- | --- |
| `AuthStatus` (`AUTH_STATUSES`) | `MFA_REQUIRED`, `AUTHENTICATED`, `ORGANISATION_REQUIRED` | first two confirmed live; the third is ASSUMED (the doc names it, but it may be an error code instead) | `features/auth/types.ts` |
| `RoleStatus` | `ACTIVE`, `INACTIVE` | doc enum | `features/roles/types.ts` |
| `SessionStatus` | `ACTIVE`, `LOGGED_OUT`, `EXPIRED`, `TERMINATED`, `REVOKED` | doc enum | `features/sessions/types.ts` |
| `SessionEndedReason` | `LOGOUT`, `IDLE_OR_MAX_LIFETIME`, `TERMINATED_BY_ADMIN`, `PASSWORD_RESET`, `ACCOUNT_DISABLED` | doc enum | `features/sessions/types.ts` |
| `AccountStatus` | `ACTIVE`, `INVITED`, `DISABLED` | ASSUMED (doc says only `string`; `ACCOUNT_DISABLED` hints at `DISABLED`) | `features/admins/types.ts` |
| `InviteStatus` | `PENDING`, `EXPIRED` | ASSUMED (the list endpoint returns pending invites only) | `features/admins/types.ts` |
| `TenantStatus` | `ACTIVE`, `SUSPENDED` | ASSUMED (from the suspend and activate endpoints) | `features/tenants/types.ts` |

`subscriptionTier` stays a plain `string`, the one deliberate exception. No values are known at all, and plans are configured data (feature 16), so they are likely not a fixed list.

### Domain type catalog

Response rows use `Domain<Schema<"X">, Nullable, Overrides>`: any field not listed as nullable or overridden is required and non null. `...Input` rows use `Input<Schema<"X">, Overrides>` and keep the wire's own required list (the client sends them). Because both helpers are shallow, every nested object or array is overridden with its domain type below. Date fields need no override, because `IsoDateTime` and `IsoDate` are aliases of `string`: declare them in an override only where it helps the reader.

| Type | Wire schema | Helper | Nullable | Overrides | File |
| --- | --- | --- | --- | --- | --- |
| `LoginInput` | `LoginRequest` | Input | | `portal?: Portal` | `features/auth/types.ts` |
| `Challenge` | `Challenge` | Domain | | `devCode?: string \| null` (dev only, the code until the backend has email) | same |
| `AuthResult` | `AuthResult` | Domain | | `status: AuthStatus`, `challenge: Challenge \| null`, `session: Tokens \| null` | same |
| `Tokens` | `Tokens` | Domain | `trustedDeviceToken`, `trustedDeviceExpiresAt` | `user: UserView` | same |
| `UserView` | `UserView` | Domain | `tenantSlug` | `portal: Portal` | same |
| `Me` | `MeResponse` | Domain | `tenantSlug` | `portal: Portal`, `assignedRole: AssignedRole`, `permissions: ModuleAccess[]` | same |
| `AssignedRole` | `AssignedRole` | Domain | | `status: RoleStatus` | same |
| `ModuleAccess` | `ModuleAccess` | Domain | | (`module` stays `string`) | same |
| `VerifyInput`, `ResendInput`, `RefreshInput`, `TokenInput`, `ResetPasswordInput`, `AcceptInviteInput` | `VerifyRequest`, `ChallengeRequest`, `RefreshRequest`, `TokenRequest`, `ResetPasswordRequest`, `AcceptInviteRequest` | Input | | | same |
| `ForgotPasswordInput` | `ForgotPasswordRequest` | Input | | `portal?: Portal` | same |
| `ResetView`, `InviteView` | same names | Domain | | `InviteView.portal: Portal` | same |
| `MessageResponse` | `MessageResponse` | Domain | | `devResetLinks?: string[] \| null` (dev only) | same |
| `RoleCard` | `RoleCard` | Domain | | `status: RoleStatus`, `adminsAssigned: AdminsAssigned`, `lastModifiedBy: ModifiedBy \| null` | `features/roles/types.ts` |
| `RoleDetail` | `RoleDetail` | Domain | | `status: RoleStatus`, `adminsAssigned: AdminsAssigned`, `lastModifiedBy: ModifiedBy \| null`, `permissions: ModulePermission[]` | same |
| `AdminsAssigned` | `AdminsAssigned` | Domain | | `preview: Person[]` | same |
| `Person` | `Person` | Domain | `avatarUrl` | | same |
| `ModulePermission`, `ModifiedBy`, `PermissionModule` (wire `Module`) | same | Domain | | (`module` and `key` stay `string`) | same |
| `RoleInput` | `RoleInput` | Input | | `status?: RoleStatus`, `permissions?: PermissionInput[]` | same |
| `PermissionInput` | `PermissionInput` | Input | | (`module` stays `string`, so a module the UI does not know still round trips) | same |
| `RoleStatusInput` | `StatusRequest` | Input | | `status?: RoleStatus` | same |
| `AdminRow` | `AdminRow` | Domain | `avatarUrl`, `lastLoginAt`, `roleId`, `roleName` | `accountStatus: AccountStatus` | `features/admins/types.ts` |
| `AssignedUser` | `AssignedUser` | Domain | `avatarUrl` | `accountStatus: AccountStatus` | same |
| `PendingInvite` | `PendingInvite` | Domain | `roleId`, `roleName` | `status: InviteStatus` | same |
| `InviteCreated` | `InviteCreated` | Domain | `tenantSlug`, `roleId`, `roleName` | `portal: Portal`, `devInviteLink?: string \| null` (dev only) | same |
| `TenantInviteInput`, `PlatformInviteInput`, `AssignRoleInput` | `TenantInviteRequest`, `PlatformInviteRequest`, `AssignRequest` | Input | | | same |
| `SessionUser` | `SessionUser` | Domain | `avatarUrl` | | `features/sessions/types.ts` |
| `SessionRow` | `SessionRow` | Domain | `tenantSlug`, `organisationName` | `status: SessionStatus`, `portal: Portal`, `user: SessionUser` | same |
| `SessionDetail` | `SessionDetail` | Domain | `tenantSlug`, `organisationName`, `expiresAt`, `endedAt`, `endedBy` | `status: SessionStatus`, `endedReason: SessionEndedReason \| null`, `portal: Portal`, `user: SessionUser` | same |
| `SessionSummary` | `Summary` | Domain | | | same |
| `SessionTimeoutInput` | `TimeoutRequest` | Input | | `idleTimeoutMinutes: number \| null` (null puts it back to the default) | same |
| `SessionTerminated` | `Terminated` | Domain | | `session: SessionDetail` | same |
| `TenantSummary` | `TenantSummary` | Domain | `payoutBankCode`, `payoutAccountMasked` | `status: TenantStatus` | `features/tenants/types.ts` |
| `ProvisionTenantInput` | `SystemTenantProvisioningRequest` | Input | | | same |

The roles "Stat cards" endpoint (`GET .../roles/summary`) gets no type: the doc points it at the sessions `Summary` schema by mistake (Follow-up). `PageRoleCard` and `PageSessionRow` are read as `Page<RoleCard>` and `Page<SessionRow>` (AC-3).

### Module catalog (`features/permissions/modules.ts`)

| Portal | Module key | Label | Status |
| --- | --- | --- | --- |
| Platform | `TENANT_MANAGEMENT` | Tenant Management | confirmed live |
| Platform | `SUBSCRIPTION_BILLING` | Subscription & Billing | confirmed live |
| Platform | `PLATFORM_MONITORING` | Platform Monitoring | confirmed live |
| Platform | `ACCESS_MANAGEMENT` | Access Management | confirmed live |
| Platform | `SYSTEM_CONFIGURATION` | System Configuration | confirmed live |
| Platform | `SUPPORT_ESCALATION` | Support & Escalation | confirmed live |
| Tenant | `CARE_STAFF` | Care & Staff | confirmed (doc example) |
| Tenant | `VISIT_OPERATIONS` | Visits & Operations | ASSUMED |
| Tenant | `CLINICAL_MANAGEMENT` | Clinical Management | ASSUMED |
| Tenant | `FINANCE` | Finance | ASSUMED |
| Tenant | `TRAINING_COMPETENCY` | Training & Competency | ASSUMED |
| Tenant | `COMPLIANCE` | Compliance | ASSUMED |
| Tenant | `COMMUNICATION` | Communication | ASSUMED |
| Tenant | `REPORTS_ANALYTICS` | Reports & Analytics | ASSUMED |
| Tenant | `ACCESS_MANAGEMENT` | Access Management | ASSUMED (same key as platform) |
| Tenant | `SYSTEM_CONFIGURATION` | System Configuration | ASSUMED (same key as platform) |

The tenant draft mirrors the tenant sidebar groups, because the 6 real platform modules match the platform sidebar groups one to one. `ModuleKey` is the union of both lists, and the two shared keys count once.

### Access levels (ASSUMED until backend confirms)

- **read**: see the module's pages and data.
- **write**: everyday actions, such as create, edit, decide, invite, assign, and terminate a session.
- **configure**: change how the module works, such as role definitions and the permission matrix, defaults like the idle timeout, thresholds, rates, and gateways.

The levels are independent flags, never a ladder: `configure` does not imply `write`. Later features should map the old spec 0003 names like this when they wrap controls in `<Can>`:

| Old name (spec 0003) | New permission |
| --- | --- |
| `kyc.view`, `users.view`, `supervisors.view` | `CARE_STAFF.read` |
| `kyc.decide`, `users.freeze`, `users.deactivate`, `supervisors.manage` | `CARE_STAFF.write` |
| `roles.manage` | `ACCESS_MANAGEMENT.configure` |
| `admins.manage`, session terminate, a single session's timeout | `ACCESS_MANAGEMENT.write` |
| the default idle timeout for everyone | `ACCESS_MANAGEMENT.configure` |
| `intake.decide` | `CLINICAL_MANAGEMENT.write` |
| `incidents.manage`, `matching.manage` | `VISIT_OPERATIONS.write` |
| `devices.manage` (safe ranges) | `VISIT_OPERATIONS.configure` |
| `payroll.disburse` | `FINANCE.write` |
| `fx.manage`, `gateways.manage`, `plans.manage` | `FINANCE.configure` |
| `reports.generate` | `REPORTS_ANALYTICS.write` |
| `tickets.manage` | `COMMUNICATION.write` |
| `config.manage` | `SYSTEM_CONFIGURATION.configure` |

### Route permission map

| Path | Needs (`anyOf`) | Portals |
| --- | --- | --- |
| `/` | signed in | both |
| `/kyc`, `/users`, `/supervisors` | `CARE_STAFF.read` | TENANT |
| `/visits`, `/incidents`, `/matching`, `/devices` | `VISIT_OPERATIONS.read` | TENANT |
| `/intake`, `/emar` | `CLINICAL_MANAGEMENT.read` | TENANT |
| `/finance`, `/payroll`, `/fx`, `/gateways`, `/plans` | `FINANCE.read` | TENANT |
| `/audit` | `COMPLIANCE.read` | TENANT |
| `/tickets` | `COMMUNICATION.read` | TENANT |
| `/reports`, `/analytics` | `REPORTS_ANALYTICS.read` | TENANT |
| `/roles`, `/admins`, `/settings/sessions` | `ACCESS_MANAGEMENT.read` | both |
| `/settings` (covers `/settings/staff`, `/settings/notifications`) | `SYSTEM_CONFIGURATION.read` | both |
| `/tenants` | `TENANT_MANAGEMENT.read` | PLATFORM |
| `/billing` | `SUBSCRIPTION_BILLING.read` | PLATFORM |
| `/monitoring` | `PLATFORM_MONITORING.read` | PLATFORM |
| `/escalations` | `SUPPORT_ESCALATION.read` | PLATFORM |

### Stub fixture roles (`features/auth/stubMe.ts`, every line `// STUB:`)

| Email | Portal | Role name | Modules (levels) |
| --- | --- | --- | --- |
| `platform@careconnect.test` | PLATFORM | Platform Owner (system) | all 6 platform modules, read, write, configure |
| `clinical@careconnect.test` | TENANT | Clinical Manager | `CLINICAL_MANAGEMENT` rw, `VISIT_OPERATIONS` rw, `CARE_STAFF` r, `REPORTS_ANALYTICS` r |
| `finance@careconnect.test` | TENANT | Finance Manager | `FINANCE` rwc, `REPORTS_ANALYTICS` r, `CARE_STAFF` r |
| `kyc@careconnect.test` | TENANT | KYC Officer | `CARE_STAFF` rw |
| `supervisors@careconnect.test` | TENANT | Supervisor Manager | `CARE_STAFF` rw, `VISIT_OPERATIONS` r |
| `support@careconnect.test` | TENANT | Support Agent | `COMMUNICATION` rw, `CARE_STAFF` r |
| `readonly@careconnect.test` | TENANT | Read Only Viewer | read on every tenant module except `ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION` |
| any other | TENANT | Tenant Admin (system) | every tenant module, read, write, configure |

Each fixture is a full `Me`, with every key present:
- `id`: `00000000-0000-4000-8000-00000000000N`, where N is the row number in the table above (1 to 8).
- `email`: the typed email, trimmed and lowercased.
- `fullName`: `"Stub <Role name>"`.
- `role` (the legacy string): `"ROLE_SUPER_ADMIN"` for platform and `"ROLE_TENANT_ADMIN"` for tenant fixtures.
- `portal`, `tenantSlug`, `organisationName`: `"TENANT"`, `"brightcare"` and `"Bright Care"` for tenant fixtures, and `"PLATFORM"`, `null` and `"CareConnect"` for platform.
- `sessionId`: `"SES-STUB0001"`.
- `assignedRole`: `{ id: 10000000-0000-4000-8000-00000000000N, name: <Role name>, status: "ACTIVE", isSystem }`, where `isSystem` is `true` only for Platform Owner and Tenant Admin.
- `canManageAccess`: `true` only when the role holds `ACCESS_MANAGEMENT.configure`.
- `permissions`: one entry per listed module, with `label` from `MODULE_LABELS` and the three flags. Unlisted modules are left out.

### Field limits (`lib/limits.ts`)

| Key | Value | Wire source |
| --- | --- | --- |
| `session.idleTimeoutMinutes` | `{ min: 5, max: 720 }` | `TimeoutRequest` description only |
| `shift.cancelReason` | 500 | `Cancel.reason` |
| `shift.serviceType` | 100 | `ShiftOffer.serviceType` |
| `kyc.decisionReason` | 1000 | `Decision.reason` |
| `certificate.reviewNote` | 1000 | `CertificateReview.note` |
| `competency.title` | 200 | `CompetencyBody.title` |
| `competency.description` | 1000 | `CompetencyBody.description` |
| `competency.details` | 2000 | `CompetencyBody.details` |
| `carePlan.approvedBy` | 200 | `PlanApproval.approvedBy` |

`LIMITS` is nested by the part before the dot (`{ session: { idleTimeoutMinutes: { min: 5, max: 720 } }, shift: { cancelReason: 500, serviceType: 100 }, ... }`). Forms read these in their yup schemas (`.max(LIMITS.shift.cancelReason)`) and pass them to the input's `maxLength` and character counter. Money precision and other FRD limits join this file when their endpoints exist.

**State transitions**: none owned here. Session and invite lifecycles belong to features 11 and 13. The unions above only name the states.

**API surface**: this feature calls no endpoint. It types these groups for feature 3 to call: auth (`/api/v1/admin/auth/*`), roles (`/{sys|tenant}/roles*`), admins and invites (`/{sys|tenant}/admins*`), sessions (`/{sys|tenant}/sessions*`), and tenants (`/sys/tenants*`). The platform (`sys`) and tenant routes share the same schemas, so one domain type serves both. Picking the prefix from `Portal` is feature 3's job.

**Value sourcing**:

| Action | Value produced / displayed | Source |
| --- | --- | --- |
| Build the signed in admin | `id`, `email`, `fullName`, `portal`, `tenantSlug`, `organisationName`, `sessionId`, `canManageAccess` | `Me` from `GET /auth/me` (stub: `stubMe.ts` fixture) |
| Build the signed in admin | `role` | `Me.assignedRole` |
| Build the signed in admin | `permissions` | `flattenModuleAccess(Me.permissions)` |
| Header and account menu | role label | `AdminUser.role.name` |
| Header and account menu | portal label | `PORTAL_LABELS[AdminUser.portal]` |
| Route guard and nav | section access | `ROUTE_PERMISSIONS` (this spec) checked against `AdminUser.permissions` and `AdminUser.portal` |
| Module names in UI | module label | `MODULE_LABELS` (same text as the API's `label`) |
| Any status badge | label | `humanizeEnum(value)`; tone from the screen's own map with a neutral fallback |
| Any form limit | max length or range | `LIMITS`, checked against `lib/api/openapi.json` by test |
| Generated types | every wire field | `lib/api/openapi.json` snapshot, from `OPENAPI_URL` |

**Key invariants**:
- No type for a typed endpoint exists outside `Domain<Schema<...>>` or `Input<Schema<...>>` (the one exception is the generic `Page<T>`, tied to the wire by a key test), so the snapshot is the single source of truth for field names.
- `lib/api/openapi.d.ts` is generated only from the committed snapshot, and nobody edits it by hand.
- An unknown module or a missing flag grants nothing (fail closed). Permissions only hide controls, never disable them (spec 0003 still holds).
- Nothing branches on the role name or the legacy `role` string, only on permissions and portal.
- Every assumption in code carries `// ASSUMED:`, and every stub line still carries `// STUB:`.

**Security model**: types only, no new data access. The UI gate stays a convenience, and the API checks every call (`PERMISSION_DENIED`). The `devCode`, `devInviteLink`, and `devResetLinks` fields are dev only conveniences that the real backend will stop sending. They are typed optional or nullable, so no screen may depend on them being present. Tokens are typed here, but storing them is decided by feature 3 or 5, not in this spec.

**Configuration required**:
- `OPENAPI_URL`: base URL that `yarn api:pull` reads the document from. Optional, defaults to the dev server. Not a secret.

**Critical test scenarios**:
- Happy path: the Platform Owner fixture goes through `toAdminUser`, holds `TENANT_MANAGEMENT.read`, sees Tenant Management in the nav, and opens `/tenants`. Verifies **AC-9**, **AC-10**, **AC-12**, **AC-13**.
- Failure case: `flattenModuleAccess` given a `BILLING_V2` module grants nothing and warns once. `Domain` given a key that is not on the schema fails to compile. Verifies **AC-2**, **AC-9**.
- Auth/permission: the KYC Officer fixture is denied `/finance` and sent home with the access message. The Read Only Viewer fixture holds no `.write` or `.configure` and cannot open `/roles`. Verifies **AC-12**, **AC-13**.
- Drift: changing one `maxLength` in the snapshot fails `lib/limits.test.ts`. Rerunning `api:types` on an unchanged snapshot gives no diff. Verifies **AC-1**, **AC-14**.

## Build plan

Tracer Bullet: the first task proves one real thread, from the snapshot to a guarded page, before any breadth.

1. **Thin thread.** Add `openapi-typescript`, `scripts/pull-openapi.mjs`, the `api:pull` and `api:types` scripts, `.prettierignore`, and the ESLint ignore. Commit the snapshot (skim its `example` values for real personal data first) and the generated file. Add `Schema`, `Domain`, `Input` and the shared primitives in `lib/api/types.ts` with their type tests. Add `Me`, `AssignedRole`, `ModuleAccess`, the platform half of `modules.ts`, `flattenModuleAccess`, the new `AdminUser`, and `toAdminUser`. Switch the stub to the Platform Owner fixture, switch `Portal` casing, and map the 4 platform sections plus `/roles`, `/admins`, `/settings`. Proves: signed in as `platform@careconnect.test`, you land on `/tenants` through the real types. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-9**, **AC-10**, **AC-11**.
2. **Thicken permissions.** Add the tenant modules, the access level doc, the derived `PERMISSIONS`, the full route map including `/settings/sessions`, all stub fixtures in `stubMe.ts` with `stubAdminUser`, `PORTAL_LABELS` in `portals.ts`, and `fullName` and `role.name` in the account menu, home welcome and header. Delete `catalog.ts`, `catalog.test.ts`, `AdminRole`, `ROLE_LABELS`, and `DEFAULT_ROLE_PERMISSIONS`. Update the permissions, shell, and auth tests to use `stubAdminUser`. Satisfies **AC-8**, **AC-10**, **AC-12**, **AC-13**, **AC-15**.
3. **Domain types by area.** Add the status unions and `humanizeEnum`, then the auth, roles, admins, sessions, and tenants types from the catalog. Leave KYC, shifts, and the other untyped map endpoints out. Satisfies **AC-4**, **AC-5**, **AC-6**, **AC-7**.
4. **Limits.** Add `lib/limits.ts` and its snapshot test. Satisfies **AC-14**.
5. **Close.** Run lint, test, build, and `tsc`, then check that the `ASSUMED:` grep matches this spec's assumed rows. Satisfies **AC-15**.

## Consequences

**Positive**:
- A backend rename or removed field fails `tsc` the day the snapshot is refreshed, not in a demo.
- The real sign in (feature 5) and the HTTP client (feature 3) drop straight onto `Me` and `toAdminUser`, so no screen changes when the stub goes.
- Custom roles from Role Management work with no code change, because pages gate on modules and not on role names.

**Negative / tradeoffs**:
- Module level permissions are coarser than the FRD's per action list. Anyone with `CARE_STAFF.write` can decide KYC and also manage supervisors. If product needs finer control, the backend has to add modules or levels; the UI cannot invent it.
- The tenant module keys, the meaning of the levels, three status unions, and `ORGANISATION_REQUIRED` are assumptions. When the real tenant list arrives, the catalog, the route map, and the fixtures change, and `tsc` points at each stale name.
- This reworks code from features 4 and 6, which are already done, and partly overrides spec 0003's catalog and fixed roles. Their verify notes describe names that no longer exist.
- The KYC slice (features 7 and 8) gets no shared types and must define its own until the backend types those endpoints.
- A new dev dependency, and a snapshot that someone has to remember to refresh (`yarn api:pull`) when the backend ships.

**Neutral**:
- Spec 0002 (TOTP) no longer matches the backend: the real flow is an emailed code with a challenge, resend limits, refresh tokens, and trusted devices. Until email sending exists, the code comes back in the response as `devCode`.
- Two generated files join the repo and are kept out of formatting and linting.

## Follow-up

- [ ] Ask backend: publish the tenant module list (or confirm the draft keys above).
- [ ] Ask backend: confirm what `write` and `configure` mean per module.
- [ ] Ask backend: fix the `Summary` name collision (rename the roles stat card DTO) so `GET .../roles/summary` is typed correctly; feature 12 types it then.
- [ ] Ask backend: add `required` lists and enums to the DTOs (`accountStatus`, invite `status`, tenant `status`, `subscriptionTier`, `AuthResult.status`), plus `@Min(5) @Max(720)` on `TimeoutRequest.idleTimeoutMinutes`, so the generator confirms what this spec assumes.
- [ ] Ask backend: give the untyped map endpoints (KYC, certificates, competencies, shifts, care plans, command center) real response DTOs.
- [ ] Ask backend: say whether `ORGANISATION_REQUIRED` is an `AuthResult.status` or an error code.
- [ ] Check `Page.page`: call one paginated endpoint with `page=0` and `page=1` to learn whether pages start at 0 or 1, before feature 3 wires the data table.
- [ ] Spec 0002 should be revised from TOTP to the emailed code flow before feature 5 continues.
- [ ] Spec 0003's permission catalog, default roles, and `AdminRole` are replaced by this spec; mark that section of 0003 as overridden.
- [ ] Scope: feature 2's done line should be narrowed to typed live endpoints (money precision moves to the finance features), and feature 3 can rely on these types.
- [ ] For `/sync`: `features/permissions/AGENTS.md` describes the old 38 names and role emails, and needs the module model. Root `AGENTS.md` should mention `yarn api:pull` and `yarn api:types`, and the `// ASSUMED:` marker. Record the declined Agent Skill and MCP offer for `openapi-typescript`.
