# Verify: tenant settings access · spec 0009 · updated 2026-12-14

_Steps derived from spec 0009 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## UI / manual

- [ ] Sign in on the tenant portal as any email that is not a listed fixture (for example `tenantadmin@careconnect.test`) → the sidebar shows the Settings group with Roles, Admins, Sessions, Staff, Notifications and Settings → AC-3
- [ ] As that built in Tenant Admin, open `/roles`, `/roles/new`, `/roles/edit/<id>`, `/admins`, `/settings/sessions`, `/settings/sessions/<id>`, `/settings/staff`, `/settings/notifications` and `/settings` → each page opens, no redirect home → AC-3
- [ ] As that built in Tenant Admin, open a session detail → Terminate and the editable timeout card are shown → AC-9
- [ ] Sign in on the tenant portal as `finance@careconnect.test` (custom tenant role) → the Settings group is absent from the sidebar → AC-4
- [ ] As `finance@careconnect.test`, open `/settings/sessions` directly → the guard sends you home → AC-4
- [ ] Sign in on the platform portal as `platform@careconnect.test` → Settings pages still open through the platform's own matrix rows, and no tenant derived grants appear → AC-2
- [ ] Sign in on the platform portal as `auditor@careconnect.test` → open a session detail → no Terminate button, and the timeout card is read only → AC-8, AC-9
- [ ] As `auditor@careconnect.test`, try to terminate that session (or call `POST /admin/sys/sessions/<id>/terminate` in the mock) → 403 `PERMISSION_DENIED` → AC-11
- [ ] As `finance@careconnect.test`, call `GET /admin/tenant/sessions` in the mock → 403 `PERMISSION_DENIED` → AC-11, AC-12
- [ ] As the built in Tenant Admin, terminate a session and save a timeout override → both succeed → AC-9
- [ ] Open the permission matrix for a row with `write: true, read: false` → the admin gets both `.read` and `.write`; a row with `configure: true` gets `.read` and `.configure` only → AC-5
- [ ] Check `TENANT_MODULES` in `features/permissions/modules.ts` → 11 entries, `DASHBOARD` to `SUPPORT`, no `ACCESS_MANAGEMENT` or `SYSTEM_CONFIGURATION` → AC-6
- [ ] Check the stub Tenant Admin's `AdminUser.permissions` in Redux devtools → 39 names (33 row grants plus 6 derived) → AC-7
- [ ] Check `mocks/fixtures/stubMe.ts` → `auditor@careconnect.test` sits directly before the `null` row, and `mocks/fixtures/roles.ts` has no stored role for it → AC-8
- [ ] Check a role write on both portals (create, edit, status, delete, assign) → still gated on `ACCESS_MANAGEMENT.configure` → AC-10
- [ ] Check specs 0005 and 0008 → each carries the "Amended by 0009" line, and 0008 AC-11, AC-13, AC-15 and AC-18 say `configure` → AC-13

## Commands

- [ ] `yarn test` → 97 files and 1179 tests pass → AC-14
- [ ] `yarn tsc --noEmit` → no errors → AC-14
- [ ] `yarn lint` → no errors, contrast check passes → AC-14
- [ ] `yarn build` → production build succeeds → AC-14
- [ ] `yarn test features/permissions/builtInRole.test.ts` → the six derived grants appear only for an active built in tenant role; platform, custom and inactive callers get none → AC-1, AC-2
- [ ] `yarn test features/permissions/flatten.test.ts` → write or configure implies read, neither implies the other, order and duplicates hold → AC-5
- [ ] `yarn test features/permissions/routes.test.ts features/shell/nav.test.ts` → the built in Tenant Admin is allowed every Settings path and sees the group; a custom tenant role is denied and sees no group → AC-3, AC-4
- [ ] `yarn test mocks/fixtures/stubMe.test.ts` → the Tenant Admin has 11 rows and 39 permissions; the auditor row is in place → AC-7, AC-8
- [ ] `yarn test mocks/handlers/roles.test.ts mocks/handlers/sessions.test.ts` → every GET needs read, every write needs configure, and the 403 order is 401, wrong portal, missing permission, then 404 or validation → AC-11, AC-12
- [ ] `yarn test features/sessions/components/SessionDetailScreen.test.tsx` → Terminate and the editable card need configure; a write only caller sees the read only card → AC-9

## Acceptance-criteria coverage

- AC-1 covered by the built in Tenant Admin sign in and `builtInRole.test.ts` · AC-2 covered by the platform and custom role steps and `builtInRole.test.ts` · AC-3 covered by the Settings page walk and `routes.test.ts` / `nav.test.ts` · AC-4 covered by the custom role steps and `routes.test.ts` / `nav.test.ts` · AC-5 covered by the matrix step and `flatten.test.ts` · AC-6 covered by the `TENANT_MODULES` check · AC-7 covered by the 39 permission check and `stubMe.test.ts` · AC-8 covered by the auditor fixture check and `stubMe.test.ts` · AC-9 covered by the session detail steps and `SessionDetailScreen.test.tsx` · AC-10 covered by the role write check · AC-11 covered by the 403 steps and the handler tests · AC-12 covered by the tenant sessions 403 step and `caller.test.ts` · AC-13 covered by the spec amendment check · AC-14 covered by the four commands
