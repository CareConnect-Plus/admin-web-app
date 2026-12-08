# Review, develop, 2026-12-08

**Reviewed by**: Sonnet 5.5 (author on a different model)
**Scope**: 67 files (30 modified, 37 new), uncommitted on develop vs HEAD
**Verdict**: Approve with nits

## Summary
This change builds Role Management on both portals: the list, details, create and edit screens, the status switch, delete with its two dialogs, the self lockout refresh, a shared avatar, a full MSW roles group and the route entries. It follows spec 0007 closely and respects the project rules (apiClient only, mocks marked STUB and ASSUMED, Can wraps every write control, DisabledReason only for state blocks, no manual memoisation). I found no blockers or majors. `tsc`, `eslint` and the related vitest suites (42 files, 455 tests) all pass. The issues are small edge cases in the form controller and a few drive by changes to shared components.

## Minor
### 🟡 Edit Save does nothing while the module list is loading or failed, `features/roles/hooks/useRoleFormController.ts:116`
**Problem**: `onSubmit` returns silently when `modules` is undefined. On Create this is hidden because the empty matrix fails the "at least one permission" rule. On Edit the form is seeded from the role's own rows, so validation passes, the submit is a silent no op, and Save looks dead (no toast, no message, no focus move).
**Why it matters**: AC-5 says a submit is refused until modules load, but the admin gets no signal. If the modules call fails, the only hint is the error panel inside the matrix card.
**Suggested fix**: Make validation fail (or show a message and focus the matrix card) when the module list is not loaded, on Edit as well as Create. Or hide the early return behind a visible error under the matrix.

### 🟡 A stale module key can satisfy "at least one permission" but is never sent, `features/roles/hooks/useRoleFormController.ts:53`
**Problem**: `hasAnyFlag` counts every key in the form matrix, but on Edit, if the module list is not loaded when the form mounts, the matrix is seeded from the role's rows, including a key the server no longer lists. `toRoleInput` later drops that key. A role whose only grant is a dropped key passes validation and sends an empty `permissions` array.
**Why it matters**: It breaks the invariant "a saved role always has at least one ticked flag" in a rare race.
**Suggested fix**: Run the at least one check against the module keys the payload will actually send (for example through `toRoleInput`), not the raw matrix.

### 🟡 Handled save errors leave the confirm dialog throwing, `features/roles/hooks/useRoleFormController.ts:124`
**Problem**: `lastSaveFailed` stays true when `onError` handles an error and returns true (the `SYSTEM_ROLE_LOCKED` case). The confirm dialog's `onConfirm` then throws "save failed" and stays open while the page navigates away.
**Why it matters**: Harmless today because navigation unmounts it, but the flag does not mean what its name says and will bite when another handled code is added.
**Suggested fix**: Set the flag from the outcome (saved, handled, failed) instead of a single boolean.

### 🟡 `console.warn` runs on every render of the summary, `features/roles/components/RolesSummary.tsx:25`
**Problem**: `figure()` warns during render, so a missing field warns again on each re-render and in React strict mode twice.
**Why it matters**: Development noise that can hide other warnings. Spec only asks for a development warning naming the field.
**Suggested fix**: Warn once per field (a module level set) or from an effect on the query result.

### 🟡 No tests for the shared component changes, `components/patterns/page/page-header.tsx`, `breadcrumb.tsx`, `components/ui/switch.tsx`, `components/patterns/dialogs/blocking-dialog.tsx`
**Problem**: `titleAddon`, breadcrumb `icon`, Switch `ariaDisabled` and readOnly, and BlockingDialog `icon` have no direct tests. They are exercised only through role screen tests (and `Not available` for MetricCard is covered in RolesScreen tests). Pagination and table filter changes do have tests.
**Why it matters**: These are shared by later features, and a regression would show up far from the cause.
**Suggested fix**: Add small tests beside each component, mainly that an aria-disabled Switch refuses a change and that an icon crumb keeps its label for screen readers.

### 🟡 Task 11 asked for new contrast pairs, none recorded, `design/contrast-pairs.json`
**Problem**: The spec's fidelity task says to add new text pairs (for example the brand tint note, `text-danger` matrix error). The file is unchanged in the working tree.
**Why it matters**: If the contrast check reads this file, new color pairs go unchecked. If no new pair was needed, the task text is stale.
**Suggested fix**: Confirm which pairs the new screens introduce and add them, or note in the spec that none were needed.

## Nits
- ⚪ `components/ui/button.tsx:17`, `cursor-pointer` was added to every Button app wide and is out of Tailwind class order (the Prettier plugin would sort it). Check this is wanted outside roles, since design.md may say otherwise.
- ⚪ `components/ui/switch.tsx:35`, `aria-disabled:!bg-disabled` uses the important modifier; a variant ordering fix would avoid it.
- ⚪ `features/roles/hooks/useDiscardGuard.ts:57`, the guard covers link clicks, Cancel and unload, but not browser Back. Fine for the spec, worth a follow up note.
- ⚪ `features/roles/status.ts:43`, the key `ACCESS_MANAGEMENT` is hardcoded for the lockout check. Reasonable since route permissions use it, but the spec's follow up says tenant keys may still change.
- ⚪ `features/roles/components/RoleForm.tsx:~120`, the "select at least one permission" message shows under the card even when the module list failed to load, which reads oddly beside the error panel.

## Strengths
- Clean data layer: typed `rolesApi`, key factory and query options, mutations write the returned role into `detail(id)` and invalidate, `modules` stays fresh for the session, and the app wide mutation toast is switched off where the form shows its own errors.
- Pure `matrix.ts` and `status.ts` hold the flag rules, payload builder, dirty check and lockout rule, each with focused unit tests (Write implies Read is also enforced in the payload).
- Permissions are handled by the book: `Can` outside `DisabledReason`, built in blocks use `DisabledReason`, route entries added with guard tests, and a read only viewer fixture for AC-16.
- The mock layer is thorough: both portals, STUB and ASSUMED marks, a handler test file, and `/auth/me` reading the store so self lockout works end to end in mock mode.
- Careful edge handling: switch reverts on failure and stays busy during the call, race `ROLE_IN_USE` swaps the confirm for the block, the form never reinitialises, and discard prompts also cover sidebar and breadcrumb links.

## Test coverage
Good. New logic has tests: matrix, status, limits, route guard, mock handlers (`mocks/handlers/roles.test.ts`), stubMe, avatar stack, the discard guard hook, and component tests for the list, create, edit, details and actions (covering validation, error mapping, self lockout, delete block, deactivate warning, read only admin). Gaps are the shared component additions listed above and the two silent submit paths on Edit (modules not loaded) which no test pins down.
