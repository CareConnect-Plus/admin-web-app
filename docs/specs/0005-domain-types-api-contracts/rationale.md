# 0005. Rationale: domain types generated from the admin API contract

## Context

The scope planned this feature on the belief that the backend had no contract yet, so every type would be lifted from the FRD (the functional requirements document) and marked assumed. That changed. The admin service now publishes an OpenAPI document (a machine readable list of every endpoint and payload) with 60 operations across auth, roles, admins and invites, sessions, tenants, and a first set of tenant endpoints for KYC, shifts, and care plans.

The document is uneven. Springdoc (the Java tool that produces it) marks every response field optional, most statuses are a bare `string` with no list of values, and the KYC, shift, certificate, care plan, and command center endpoints return untyped maps. Two classes named `Summary` collide, so the roles stat card endpoint points at the sessions schema. The live server is more regular than the document. The responses you pasted show that every key is always present and empty values come as `null`.

It also contradicts code that has already shipped. Sign in is an emailed 6 digit code with a challenge, not TOTP (spec 0002). Permissions are a matrix of modules, each with read, write, and configure flags, and roles are created at runtime with a UUID. Spec 0003 instead built 38 hand made `area.action` names and 7 fixed roles. Portals match spec 0004, but on the wire they are spelled `PLATFORM` and `TENANT`.

The forces are one developer, about 8 weeks left, a backend still moving under the frontend, and a Tracer Bullet build that wants every feature on one shared shape. If nothing is decided, each feature types the same payloads its own way, drift from the backend is found at demo time, and the permission model the guard uses is not the one the API enforces.

## Options considered

### Option 1: Generate wire types, then narrow them into domain types

Commit a snapshot of the document and generate raw types with `openapi-typescript`. Build every type the app uses from the generated ones through a `Domain<>` helper, which makes fields required, marks the conditional ones nullable, and swaps status strings for unions.

**Pros**:
- A backend rename breaks `tsc` as soon as the snapshot is refreshed.
- Screens get honest types: required ids and names, closed unions, `null` where the wire sends it.
- `openapi-typescript` is types only, so it does not make feature 3's decisions about the client and the cache.

**Cons**:
- Two layers to understand, and a helper type to learn.
- The narrowing is the team's claim about the wire, not the backend's, until the backend adds `required` lists.
- Someone has to run `yarn api:pull` when the backend ships.

### Option 2: Hand write every type, using the document as a reference

Read the Swagger page and write plain TypeScript types.

**Pros**:
- No new dependency, and the types read plainly.
- Full control over naming and shape.

**Cons**:
- Drift from the backend is found only at runtime.
- 60 operations' worth of typing by hand, repeated whenever the backend moves.

### Option 3: Use the generated types directly

Generate and import `components["schemas"]` everywhere.

**Pros**:
- Least code, always exactly the document.

**Cons**:
- Every field is optional and every status is a string, so screens fill with undefined checks and lose exhaustive switches.
- The doc's mistakes (the `Summary` collision) flow straight into screens.

### Option 4: Runtime schemas with zod

Define each payload as a zod schema and parse responses at the boundary.

**Pros**:
- Bad payloads are caught at runtime with a clear error.

**Cons**:
- A new runtime dependency and parse cost on every response, beside yup, which forms already use.
- The schemas are still hand written, so drift from the document is not detected any sooner.

## Rationale

Option 1 matches the forces. The backend is changing under a single developer on a deadline, so the cheapest protection is to make drift a compile error, and only generation from the published document does that. Generation alone (Option 3) is too weak because of the document's gaps. Narrowing through one `Domain<>` helper keeps the generated names as the single source of truth while letting the app state what the live server really does (every key present, `null` for empty values, known status values). Option 2 throws away the one artifact the backend already maintains, and Option 4 pays a runtime cost for a guarantee the team does not need at this stage. The API is the real security gate, and the shapes are well behaved in practice.

The permission model follows the API rather than spec 0003. Flattening `{ module, read, write, configure }` into `<MODULE>.<level>` names keeps `can()`, `<Can>`, the guard, and the nav untouched, and only the catalog and route map change. The alternative, translating modules back into the 38 old names, would keep a mapping table the backend never sees, and Role Management (feature 12) edits the module matrix directly anyway. Moving now, while no screen yet uses `<Can>` with a real name, is far cheaper than after slice 1. The cost is coarser control than the FRD describes, which is recorded as a negative and a question for the backend.

The smaller calls, and why:
- **Only typed endpoints.** Types for the untyped map endpoints would be pure guesswork. Owning features type them, which keeps feature 2 honest, at the cost of the scope's original done line.
- **Closed status unions plus a neutral fallback label.** Exhaustive switches catch a missed state at compile time, and `humanizeEnum` keeps an unexpected runtime value readable. `subscriptionTier` is the exception, because plans are configured data. Error codes stay an open string, because callers match a few codes, never switch over all of them.
- **Every key present, conditional ones `| null`.** This is what the live responses showed. Optional and null together would be vaguer than the wire.
- **ISO strings with aliases, not `Date`.** They stay serialisable for Redux and the React Query cache, and need no mapper per endpoint.
- **Plain string id aliases, not branded ids.** They are readable, and fixtures and route params need no casts. The rare id mix up is cheap to catch in review.
- **A committed snapshot rather than generating from the URL.** Builds never depend on the dev server, and backend changes arrive as a diff that can be reviewed.
- **One `lib/limits.ts`, checked against the snapshot.** The scope asked for one place, and the test catches a limit that has drifted.
- **Tenant modules drafted from the sidebar groups.** The 6 real platform modules match the platform sidebar groups one to one, which is the best available evidence for how the backend groups tenant modules. The draft is marked assumed until a tenant admin account exists.
- **Fixtures run through `toAdminUser`.** The stub exercises the same code path the real `/auth/me` will use, so turning on the real call changes data, not logic.

Runner ups for the generator: `@hey-api/openapi-ts` and `orval` both also generate clients, query hooks, or mocks. That is feature 3's decision, and `@hey-api/openapi-ts` is still before its 1.0 release.

## Evidence

### Live responses captured on 2026-12-07 (tokens and personal data left out)

- `POST /auth/login` returned `status: "MFA_REQUIRED"` and a challenge with `codeExpiresInSeconds: 600`, `resendAvailableInSeconds: 60`, `resendsRemaining: 5`, and `devCode`.
- `POST /auth/mfa/verify` returned `status: "AUTHENTICATED"` and a session with a 900 second access token, a refresh token, `sessionId: "SES-C30C663C"`, `idleTimeoutMinutes: 30`, and `trustedDeviceToken: null`. The user had `portal: "PLATFORM"`, `tenantSlug: null`, and `role: "ROLE_SUPER_ADMIN"`.
- `GET /auth/me` returned `assignedRole: { name: "Platform Owner", status: "ACTIVE", isSystem: true }`, `canManageAccess: true`, and 6 modules, all with read, write, and configure set to `true`: `TENANT_MANAGEMENT`, `SUBSCRIPTION_BILLING`, `PLATFORM_MONITORING`, `ACCESS_MANAGEMENT`, `SYSTEM_CONFIGURATION`, and `SUPPORT_ESCALATION`.
- `GET /{sys,tenant}/roles/modules` without a token returned `401 { "error": "UNAUTHORIZED", "message": "A bearer token is required." }`.

### Document gaps noted

- Every response field is optional, and the request DTOs carry `required` only where the backend added validation.
- Statuses are typed only as `string` on `AdminRow`, `AssignedUser`, `PendingInvite`, `TenantSummary`, `AuthResult`, `RoleDetail`, `RoleCard`, and `SessionDetail` (`SessionRow` and `RoleInput` do carry enums).
- The roles and sessions stat card endpoints share one `Summary` schema that has session fields only.
- Untyped map responses: KYC pending list and detail, adjudicate, certificates and certificate review, competencies, shifts (list, offer, reassign, cancel), care plan approve, incident map, clinical KPIs, and tenant provisioning and admin password.
