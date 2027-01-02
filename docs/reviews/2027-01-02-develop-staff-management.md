# Review, develop, 2027-01-02

**Reviewed by**: claude-sonnet-5-6 (author on Opus) **Scope**: 65 files,
uncommitted (Staff Management only, spec 0012) **Verdict**: Changes requested

## Summary

The change connects the staff list, profile, wallet and staff types to the API,
with mocks and tests. The quality is high. I found no way for a save to be sent
twice on its own, to be reported as saved after a refusal, or to compare against
the wrong person. The one Major is that a failed background refresh in the staff
form throws away the chosen pay band.

What I checked: `npx vitest run features/staff features/visits mocks` passed (28
files, 407 tests). ESLint on those folders printed nothing. `tsc` showed only
the two known escalation errors. I read the source files in full. I read the
test files by name and in parts, and did not read the deleted files.

## Major

### 🟠 A failed refresh wipes the chosen pay band, `features/staff/hooks/useStaffFormController.ts:136`

**Problem**: `bandsFailed` is true as soon as `type.isError` or
`activeBands.isError` is true. TanStack Query sets that when a refetch fails,
even while it still holds good data. The options then drop to nothing (or only
the saved band). The effect at line 154 sees that the chosen band is gone and
sets it to null.

**Why it matters**: The staff type query has `staleTime: 0`, so it refetches
each time you return to the tab. Say you open Add Staff, pick a type and a band,
switch tabs to copy an email, and that refetch fails. Your band is cleared, and
the hint tells you to close the window, which loses everything typed. In Edit, a
newly picked band is cleared the same way. Nothing wrong is sent, because the
band is then required. Spec AC-3 says a failed refresh keeps what is on screen.
No test covers this branch.

**Suggested fix**: Treat the bands as failed only when there is no data to show
(error and `data === undefined`). Keep using cached data when only a refresh
failed. Add a test where the refetch fails after a band is chosen, and one where
the first load fails.

## Minor

### 🟡 A refused type, band or supervisor stays in the list, `features/staff/components/StaffFormDialog.tsx:165`

**Problem**: On `STAFF_TYPE_NOT_FOUND`, `PAY_BAND_NOT_FOUND`,
`PAY_BAND_NOT_ALLOWED` or `SUPERVISOR_NOT_FOUND`, the form shows the message but
asks for none of the choices again. The same applies to Add at line 86.

**Why it matters**: The message says "Choose another", but the list still offers
the dead choice until something else triggers a refetch. You can pick it again
and be refused again.

**Suggested fix**: On these refusals, invalidate the matching picker and the
staff type query. The payout form already does this for `NO_BANK_ACCOUNT`.

### 🟡 Your own lost cancel is later blamed on someone else, `features/staff/hooks/useStaffActions.ts:79`

**Problem**: If Cancel invitation succeeds but the answer is lost, the dialog
stays open and the old record stays on screen. A second click reads a 404 and
says "Someone removed them, so nothing was changed."

**Why it matters**: The admin may think their cancel did not happen, or that a
colleague is working on the same person.

**Suggested fix**: Use neutral words, such as "This person is no longer on your
staff. The invitation may already be cancelled."

### 🟡 Clearing a staff type description may not save, `features/staff/hooks/useStaffTypeController.ts:88`

**Problem**: An empty description is left out of the PUT body. I am not sure how
the live API treats a missing key here. The mock treats it as empty.

**Why it matters**: If the server keeps the old value, you see "Staff type
updated" while the description did not change.

**Suggested fix**: Check this in the live pass (build step 10). If needed, send
an empty string on update.

### 🟡 Several form guards have no test, `features/staff/hooks/useStaffFormController.ts:183`

**Problem**: I found no test for the "Loading the pay bands" block
(`checkingBands`), or for the field each `PAY_BAND_*`, `STAFF_TYPE_NOT_FOUND`,
`SUPERVISOR_NOT_FOUND` and `EMAIL_LOCKED` refusal lands on.

**Why it matters**: The block is what stops a band from the previous staff type
being sent. A later change could remove it with all tests still green.

**Suggested fix**: Hold the type request, press Enter, and check that nothing is
sent. Add a table test for the refusal codes.

## Nits

- ⚪ `features/staff/components/detail/StaffStatusDialog.tsx:131`, use
  `OTHER_REASON` in place of the literal `"Other"`.
- ⚪ `features/staff/components/types/StaffTypeDetailScreen.tsx:302`, the
  Archive dialog has no `returnFocusTo`, and its button is gone after archiving,
  so focus is likely lost. The profile dialogs pass the page title.
- ⚪ `features/staff/components/types/CompetenciesField.tsx:69`, removing a
  competency removes the focused button. Consider moving focus to the text box.
- ⚪ `features/staff/components/StaffFormDialog.tsx:108`, "Check the list" links
  to the page you are already on, with the dialog still over it.

## Strengths

- `devInviteLink` is dropped inside `staffApi`, and a test proves it never
  reaches the mutation cache.
- Status and invitation actions all read again before sending, and compare
  against the record fixed when the dialog opened.
- `show` cancels an older read before writing the saved record, with a good race
  test.
- The payout save uses the money rule, and lost answers are never resent.
- Write controls are gated correctly between `write` and `configure`.

## Test coverage

Good overall. Clashes, lost answers, double clicks, permissions, scheduled
changes and the Lagos date are covered. The gaps are the failed pay band load
and refresh, the loading block on submit, and most field refusals.
