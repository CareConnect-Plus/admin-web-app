# Review, develop (mock caller), 2026-12-08

**Reviewed by**: Sonnet 5.5 (author on a different model)
**Scope**: 7 files (mocks/caller.ts, caller.test.ts, handlers/roles.ts auth change, lib/api/config.ts and test, providers/ApiProvider.tsx and test, spec 0006), uncommitted
**Verdict**: Approve with nits

## Summary
`mockCaller` centralises caller identity for mocked groups: mock token plus `stubMe` when auth is mocked, any non-empty bearer plus the Redux admin when auth is real, 403 on portal mismatch. It matches AC-23 and AC-24 line by line. Vitest passes (194 tests across mocks, lib/api, providers) and no type errors show in the touched files. Only minor gaps remain.

## Minor
### 🟡 No handler-level test for the roles auth swap, `mocks/handlers/roles.ts:131`
**Problem**: Every roles handler now calls `mockCaller` and `lastModifiedBy` comes from `auth.caller`, but no test exercises a roles handler with real auth or asserts `lastModifiedBy` is the store admin. Coverage is only the unit tests of `mockCaller`.
**Why it matters**: A handler that forgot the call, or still used `stubMe`, would pass the suite. The create, update and status handlers are where the identity is written.
**Suggested fix**: Add one MSW-level test with a real-auth config and a store admin that creates or updates a role and checks `lastModifiedBy`, and one that a missing bearer gets 401.

### 🟡 Trust in "any bearer" relies on a guard outside this file, `mocks/caller.ts:52`
**Problem**: Real-auth branch accepts any non-empty token. The safety rests on AC-16 (production requires `all`) and `startMockWorker` returning early. Nothing in `mockCaller` itself refuses to run when `appEnv` is `production`.
**Why it matters**: Low risk today because mocks never load in production. If a future change registers handlers elsewhere, the open check would ship silently.
**Suggested fix**: Optionally return 401 here when `config.appEnv === "production"`, as cheap defence in depth, or leave it and rely on the spec invariant.

## Nits
- ⚪ `mocks/caller.ts:42`, `Parameters<typeof selectUser>[0]` is a roundabout type for the state; a named `RootState` pick would read clearer.
- ⚪ `mocks/caller.ts:63`, the `// STUB:` comment sits above a check that applies in both modes; fine, but it reads as if only the stub path is stubbed.
- ⚪ `lib/api/config.ts:147`, `real` is computed with a second `isGroupMocked` pass; a single partition would do.

## Strengths
- Single choke point for identity, with injectable `config` and `getState` so the unit tests use plain objects and never touch the real store.
- Tests cover both modes, the leftover-mock-token case, empty full name, no bearer, no admin, and 403 in both modes; the ApiProvider tests check the log fires once and stays silent on a failed start.
- The log line names groups only, so no token leaks, and the spec records the accepted trade-offs.

## Test coverage
`mockCaller`, `mockGroupsMessage` and the start-log line are covered, including error branches. The gap is the roles handlers' use of the caller, noted above.
