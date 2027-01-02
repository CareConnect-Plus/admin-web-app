# Review, develop, 2027-01-02

**Reviewed by**: claude-sonnet-5-6 (author on Opus 5.6)
**Scope**: 148 files (90 tracked, 58 new), uncommitted
**Verdict**: Changes requested

## Summary
The change connects the seven tenant finance pages to the API and adds the steps that record payouts, collections, disputes and invoices. The money safety work is strong. Records are read again before an action, lost answers never resend on their own, and run markers live in Redux. I found one major: editing a draft invoice can move it to a different family member without showing who. The other findings are smaller.

Checks run: 410 tests passed (`features/finance`, `features/clinical`, `features/permissions`, `lib/saving`). `tsc --noEmit` was clean. ESLint was clean on `features/finance`, `lib`, `hooks`, `app/(admin)/finance`, `mocks` and `components`.

## Major

### 🟠 Editing a draft can change who gets the bill without saying so, `features/finance/lib/invoices.ts:77`
**Problem**: `memberOf` returns the only registered member before it looks at the saved name. A draft was made for Ada. Ada is later removed or is no longer registered, and only Bola is registered. The edit form selects Bola. The member picker only shows when there are two or more (`InvoiceForm.tsx:110`), so the form never names Bola. Save Draft sends Bola's id.
**Why it matters**: A patient's bill moves to another person without the admin choosing or seeing it. The spec says that with no single name match, the admin chooses again ("Edit draft: the family member chosen before"). The record page shows "Billed to" after the save, which gives one chance to notice before sending. The clash check does not help, because it compares the draft with itself and not with the family list.
**Suggested fix**: When the saved draft was addressed to a family member and the saved name does not match, show the picker and require a choice, even with one member. Add tests for the saved name match and mismatch. Today no test covers this branch, and no test checks a successful draft edit at all (the body of the PUT, with `send` false).

## Minor

### 🟡 A failed family refresh drops the chosen member, `features/finance/hooks/useInvoiceFormController.ts:233`
**Problem**: `members.isError` sets the family to "unknown" even when the member list is already loaded. A background refetch that fails (for example on window focus) hides the picker and leaves `familyMemberId` out of the request.
**Why it matters**: With two members, the admin picked one, and the server then picks or refuses. On Create, the sheet shows "Family member" instead of a name.
**Suggested fix**: Check for loaded data first. Use "unknown" only when there is no data.

### 🟡 A lost answer on a new invoice or deduction set can go unseen, `features/finance/hooks/useRun.ts:38`
**Problem**: `onLost` replaces the toast. The only message is the `RunBlock` alert at the top of the page. Nothing scrolls or moves focus to it. On these two forms the submit button is near the bottom.
**Why it matters**: AC-6 says the admin is told it may have gone through. A sighted admin may only see the spinner stop. The block still stops a second send, and the disabled button gives its reason on hover or focus.
**Suggested fix**: Scroll to the alert or focus it, or also show a toast for these two forms.

### 🟡 A collection result can land on a newer attempt, `features/finance/components/direct-debit/CollectionActions.tsx:115`
**Problem**: Record Result only checks that the collection is Pending. Admin A opens the window. Admin B records Failed and presses Retry. The collection is Pending again with one more attempt. A saves "Successful" for the old attempt, and it is sent.
**Why it matters**: A result for one bank debit is recorded against another. Retry already guards this with `attempts`. The spec table only asks for Pending, so this is a gap in the spec too.
**Suggested fix**: Also require `attempts` (and perhaps `amount`) to be unchanged, and update the spec table.

### 🟡 After a lost edit, the next save blames someone else, `features/finance/components/pay-bands/PayBandDialog.tsx:119`
**Problem**: Pay band, deduction (`DeductionFormScreen.tsx:125`) and draft invoice (`EditInvoiceScreen.tsx:104`) edits compare the newest record with the one the form opened with. If a lost PUT did save, the next Save finds the admin's own change and says "Someone else changed this record".
**Why it matters**: It is safe, but it is wrong and confusing at the moment the admin is trying to find out what happened.
**Suggested fix**: After a lost answer, compare the reread record with what was just sent. If they match, treat it as saved.

### 🟡 "Save anyway" can set the old pay rate again with no start day shown, `features/finance/hooks/usePayBandController.ts:45`
**Problem**: `isNewRate` compares with the rate the form opened with. A opens a band at 2000. B raises it to 2500. A changes only the name and chooses Save anyway. The request sends 2000 with no `effectiveDate`. The API says a missing date means today.
**Why it matters**: The rate returns to 2000 from today. The dialog does say A's values replace B's, but A never touched the rate and sees no start day.
**Suggested fix**: On Save anyway, if the newest rate differs from the rate being sent, ask for the start day or say that the rate will change.

## Nits
- ⚪ `features/finance/components/reports/ReportViews.tsx:193`, zero deductions become negative zero and show as "-₦0.00". It also uses a different minus sign from `takenOff`.
- ⚪ `features/finance/rules.ts:36`, amounts have no upper limit. A very long number passes and loses precision. Mandate registration has no second look before it is sent.
- ⚪ `features/finance/components/settlements/SettlementsScreen.tsx:162`, the 10,000 row warning reads `total` from the list, which may still be the previous filters' page.
- ⚪ `features/finance/components/settlements/SettlementsScreen.tsx:248`, a row with no `visitId` links to `/finance/settlements/`.
- ⚪ `features/finance/components/direct-debit/RunCollection.tsx:110`, a failed reread says "Nothing was saved ... changed this record", which is odd wording for a run.

## Strengths
- `useRun` marks the run in Redux before sending, keys it by organisation and clears it on any real answer. Tests cover the lost answer and the still sending cases.
- The account number stays in the form. The mutation has `gcTime: 0`, and there are tests that it is kept nowhere. Search text stays out of the URL.
- Moving the save helpers to `lib/saving.ts` keeps clinical behaviour the same by default. The new rules sit behind `money`, `onGone` and `title`.
- Write controls are consistently inside `<Can>` or the route guard, and the new invoice edit route has its `FINANCE.write` entry.

## Test coverage
Good on payouts, mandates, runs, clashes, permissions and access refusal. Gaps: the successful draft invoice edit and the saved family member match (see Major). There is no screen test for a lost answer on a payout result, dispute resolve, recalculate or invoice conversion. The shared `act` test covers the rule itself.

## What was not reviewed
Production code under `features/finance`, the shared changes and the clinical changes were read. Mocks and test files were only sampled. Deleted stubs and old pages were only checked through `tsc`. `rationale.md` and most of `verify.md` were not read. Nothing was run against the live API or in a browser. `ASSUMED:` behaviour stays unconfirmed.
