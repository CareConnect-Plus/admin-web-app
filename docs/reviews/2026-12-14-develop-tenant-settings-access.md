# Review: tenant settings access (spec 0009)

**Date**: 2026-12-14
**Branch**: develop
**Scope**: uncommitted working tree, 30 files
**Reviewer**: opus (inline, same model as the author; degraded review, not the cross model guarantee)
**Verdict**: Approve with nits

## Summary

The change does what spec 0009 asks. The derived grants live in one pure
function, `builtInTenantGrants`, and `toAdminUser` is still the only place that
builds `AdminUser.permissions`. The implied read rule is in `flattenModuleAccess`
and applies to both portals. The mock gates run in the order the spec sets out,
and the session controls now need `configure`. I found no blockers and no
majors. The findings below are documentation drift and small test gaps.

## Findings

### Minor

1. **`features/permissions/AGENTS.md:10` says `PERMISSIONS` has 42 names.**
   The code now has 51 (17 modules crossed with 3 levels). This file is the
   context every later agent reads, so the stale count will mislead. Update it
   to 51 and mention the 11 tenant modules.

2. **`docs/specs/0005-domain-types-api-contracts/index.md:41` (AC-8) still says
   `TENANT_MODULES` has 10 keys and `PERMISSIONS` has 42 names.**
   Spec 0009 AC-13 says spec 0005 gets only the amendment line, so this is by
   design. Still, a reader of 0005 now sees counts that contradict the code.
   Consider a follow up note or a small correction.

3. **`docs/specs/0009-tenant-settings-access/index.md:134` calls
   `mocks/handlers/sessions.test.ts` a new test file.**
   The file already existed and is modified, not added. The spec's list is
   slightly off. Low impact.

4. **`features/sessions/components/SessionsScreen.test.tsx:315` switches to fake
   timers without a `try/finally`.**
   If `act` throws, the suite is left with fake timers and later tests can hang.
   Wrap the fake timer block in `try/finally` and call `vi.useRealTimers()` in
   the `finally`.

5. **`features/permissions/routes.test.ts:26` (the every fixture by every route
   table) leaves out `auditor@careconnect.test`, `access@careconnect.test` and
   `viewer@careconnect.test`.**
   The auditor is covered in the roles, sessions and session detail tests, so
   this is a small gap, not a hole. Adding the three emails would make the table
   complete.

## Strengths

- The derived grant rule is one pure function with a clear doc comment, and the
  three facts it needs (tenant portal, `isSystem`, `ACTIVE`) are checked with
  `!== true` and `!== "ACTIVE"`, so missing values deny.
- `toAdminUser` dedupes with a `Set`, so a tenant `/auth/me` that already carries
  `ACCESS_MANAGEMENT` rows does not double count.
- The mock gate is one helper, `requirePermission`, and every handler calls it
  after `mockCaller`, so the 401, 403 portal, 403 permission, 404 order holds.
- The tests pin the fail closed cases: inactive built in role, custom tenant
  role, missing role, and a platform admin on the built in Platform Owner role.

## Notes

- This review ran inline on the author model because the subagent spawn was
  blocked by the auto mode classifier. It shares the author's blind spots. For
  an independent read, run `/check review` again on a different model.
