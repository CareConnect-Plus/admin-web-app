# Verify: Domain types & API contracts · spec 0005 · updated 2026-12-07

_Steps derived from spec 0005 acceptance criteria and its Value sourcing table. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

Sign in with any password and any 6 digit code other than `000000` or `111111`.

- [x] Sign in as `platform@careconnect.test` → you land home, the header and account menu show "Stub Platform Owner" and "Platform Owner", home says "Platform Owner, Platform portal", and the sidebar shows Tenant Management, Subscriptions & Billing, Platform Monitoring, Support & Escalation and Settings → AC-10, AC-11, AC-13
- [x] As the Platform Owner, open `/tenants` → the page opens (no access denied message) → AC-12, AC-13
- [x] As the Platform Owner, visit `/kyc` → sent home with the access denied message (a tenant only section) → AC-12
- [x] Sign in as `kyc@careconnect.test` → the sidebar shows Dashboard and People & Care only; People & Care tabs are KYC, Users, Supervisors → AC-12, AC-13
- [x] As the KYC Officer, visit `/finance` → sent home with the access denied message → AC-12
- [x] Sign in as `readonly@careconnect.test` → no Settings group in the sidebar; visiting `/roles` sends you home with the access message → AC-12, AC-13
- [x] Sign in as `clinical@careconnect.test` → sidebar shows People & Care, Visits & Operations, Clinical Management, Reports → AC-12, AC-13
- [x] Sign in as `finance@careconnect.test` → sidebar shows People & Care, Finance, Reports → AC-12, AC-13
- [x] Sign in as `support@careconnect.test` → sidebar shows People & Care and Communication → AC-12, AC-13
- [x] Sign in as any other email (for example `someone@careconnect.test`) → Tenant Admin: every tenant section plus the full Settings group, including Session Management → AC-12, AC-13
- [x] Sign in as ` KYC@CareConnect.TEST ` (mixed case, spaces) → you get the KYC Officer, and the account menu shows `kyc@careconnect.test` → AC-13
- [x] Training & Competency never shows in the sidebar, for any role → AC-8
- [x] In `yarn dev`, no `[permissions] Unknown module` warning appears for any stub role (every stub module is known) → AC-9

## Commands

- [x] `yarn api:types`, then `git status lib/api` → no diff → AC-1
- [x] `OPENAPI_URL=https://nonexistent.invalid yarn api:pull` → prints the reason, exits 1, and `lib/api/openapi.json` is unchanged → AC-1
- [x] `yarn api:pull` against the dev server → exits 0; any diff in `lib/api/openapi.json` is a real backend change → AC-1
- [x] Change one `maxLength` in `lib/api/openapi.json` (for example `Cancel.reason` to 499), run `yarn test lib/limits.test.ts` → fails on `shift.cancelReason`; restore the file afterwards → AC-14
- [x] `npx tsc --noEmit` → passes, which includes the `Domain` and `Input` type tests and the wire key tests for every response type → AC-2, AC-3, AC-6
- [x] `yarn test features/permissions/flatten.test.ts` → an unknown `BILLING_V2` module grants nothing and warns once → AC-9
- [x] `grep -rnE "[\"'](platform|tenant)[\"']" app features components` → no output → AC-11
- [x] `grep -rn "ASSUMED:" app features components lib` → lists exactly the 9 tenant module keys and labels, the access level meanings, `ORGANISATION_REQUIRED`, and the account, invite and tenant statuses → AC-4, AC-8, AC-15
- [x] `grep -rn "catalog\|DEFAULT_ROLE_PERMISSIONS\|ROLE_LABELS\|AdminRole\|AdminPortal" app features components lib` → no output → AC-10
- [x] `yarn lint && yarn test && yarn build && npx tsc --noEmit` → all pass → AC-15

## Value sourcing

- [x] Signed in admin fields (`id`, `email`, `fullName`, `portal`, `tenantSlug`, `organisationName`, `sessionId`, `canManageAccess`) come from the stub `Me`: platform has `tenantSlug` null and "CareConnect", tenant fixtures have "brightcare" and "Bright Care" (inspect the Redux store in devtools) → AC-10, AC-13
- [x] `role` comes from `Me.assignedRole`: the header shows `role.name`, never the legacy `ROLE_*` string → AC-10
- [x] `permissions` come from `flattenModuleAccess`: the Finance Manager holds `FINANCE.configure`, the Clinical Manager does not → AC-9
- [x] Portal label comes from `PORTAL_LABELS[portal]`: "Platform portal" and "Tenant portal" on home → AC-11
- [x] Section access comes from `ROUTE_PERMISSIONS`: holding only `ACCESS_MANAGEMENT.read` shows Roles, Users and Sessions but not Staff or Notifications → AC-12
- [x] Status labels come from `humanizeEnum`: `LOGGED_OUT` gives "Logged out", and an unknown value still renders → AC-5
- [x] Form limits come from `LIMITS`, checked against the snapshot by `lib/limits.test.ts` → AC-14

## Acceptance-criteria coverage

- AC-1: Commands 1 to 3 · AC-2: Commands 5 · AC-3: Commands 5 · AC-4: Commands 8 · AC-5: Value sourcing 6 · AC-6: Commands 5 · AC-7: no shared types for KYC, shifts and other untyped endpoints (check `features/` has none) · AC-8: UI 12, Commands 8 · AC-9: UI 13, Commands 6, Value sourcing 3 · AC-10: UI 1, Commands 9, Value sourcing 1 and 2 · AC-11: UI 1, Commands 7, Value sourcing 4 · AC-12: UI 2 to 10, Value sourcing 5 · AC-13: UI 1 to 11 · AC-14: Commands 4, Value sourcing 7 · AC-15: Commands 8 and 10
