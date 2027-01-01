# Review, develop, 2027-01-01

**Reviewed by**: Claude Sonnet (author on Claude Opus)
**Scope**: 70 files, Tenant Management (spec 0029), `dd02841` to the working tree
**Verdict**: Changes requested

## Summary

The change connects Tenant Management to the API and adds plan changes, payments, search and checks before risky saves. The safety logic is clean, mostly pure and well tested, and the 372 tests in tenants, permissions and mock handlers pass. Two gaps remain in the payment protection of AC-17. Both were reproduced with a temporary test that was removed afterwards.

## Major

### 🟠 Leaving the page while a payment is in flight leaves no mark, `features/tenants/components/RecordPaymentDialog.tsx:117`
**Problem**: The "unanswered" mark is written only after the request fails (line 137). While the request is running, nothing records that it was sent. The dialog blocks its own close, but not the browser Back button. A request can run for 30 seconds.

Path: press Record Payment, the server is slow, press Back, open the tenant again, open Record Payment. The opening read shows the old dates, there is no warning and no tick, and pressing Record sends a second `POST`.

Confirmed by running: two `POST` calls were sent, the reopened dialog showed no warning, and `payments.unconfirmed` was `{}`.

**Why it matters**: Each payment moves the renewal date one cycle, and there is no undo. AC-17 says a payment is never sent twice without the admin knowing.
**Suggested fix**: Write the mark before sending. Clear it on success, and on a 4xx refusal only if this attempt created it, so an older unanswered payment is kept. A reopened dialog will then ask for the tick. Add a test that unmounts during the request.

### 🟠 The history the admin is told to check can be out of date, `features/tenants/components/RecordPaymentDialog.tsx:141`
**Problem**: When the answer is lost and the second read also fails, nothing marks the tenant queries as old. The later opening read uses its own key (`tenantOpening`) and never updates the page. The subscription query lives in `TenantDetailView`, so changing tab does not fetch it again.

Path: the payment is recorded, the answer and the check both fail, the network returns, the admin cancels and reopens. The dialog says "This payment may already be recorded" and asks them to check Subscription History in Renewal Details. That table does not show the payment.

Confirmed by running: the reopened dialog showed the new renewal date (31 Dec 2027) and the warning, and the history table did not contain "Payment Recorded".

The same can happen when the first check runs before a slow server has saved the payment. That case is by reading only.

**Why it matters**: The tick exists so the admin checks the history. A history without the payment invites them to tick and record it again. The send is then allowed, because the dialog already holds the new dates. The page stays old until something else triggers a fetch, such as a window focus after a minute.
**Suggested fix**: Invalidate `tenantsKeys.all` after any lost payment answer, and put a successful opening read behind the page with `showVersion` when a payment is unconfirmed. Test that the history shows the event after reopening.

## Minor

### 🟡 The edit form and the configuration panel can open on old data, `features/tenants/components/TenantFormScreen.tsx:82`, `features/tenants/components/TenantDetailScreen.tsx:339`
**Problem**: The lead from the runtime check is real, and the limit is not one minute. `useState(latest)` keeps whatever is in the cache on the first render, even while a newer read is on the way. On the detail page, the panel takes the page's data, which is only fetched again on a trigger such as window focus. A tab left focused can hold data of any age. Confirmed by reading only.
**Why it matters**: The admin sees old values, then is told someone changed the tenant "after you opened it" when the change came before. No data is lost, because only typed changes are sent.
**Suggested fix**: Read again when the form or panel opens, and keep that answer as the opened version. The `opening` query already does this for payments.

### 🟡 The loss check uses a plan list that can be old, `features/tenants/components/SubscriptionSheet.tsx:118`
**Problem**: The tenant is read again before saving, but `plans` comes from the cache. If a plan's limits or features changed, the losses are worked out from the old plan. A typed limit equal to the old plan number is also left out of the request, so the new plan number applies. By reading only.
**Why it matters**: A tenant can lose a feature or drop below its use with no dialog. This needs a plan edit in the same short period, so it is rare.
**Suggested fix**: Fetch the plans together with the tenant in the check before saving, and save nothing if that fails.

### 🟡 Other lost answers leave the cache as it was, `features/tenants/api/tenantsQueries.ts:102`
**Problem**: `update`, `configure` and `provision` refresh only on success. After a lost answer on provisioning, the admin is told to look in the tenant list, which may show a cached page without the new tenant. After a lost edit or configure that did save, the next try reports that someone else changed the record. By reading only.
**Suggested fix**: Refresh in `onSettled`, or on retryable errors.

### 🟡 Tests miss both payment paths above, `features/tenants/components/tenantSafety.test.tsx:272`
**Problem**: The payment tests keep the dialog mounted during the request and read only the dialog after a lost answer.
**Suggested fix**: Add the two cases described under Major.

## Nits

- ⚪ `features/tenants/components/TenantsScreen.tsx:221`, an admin without plan access who opens a URL with `?plan=` gets a filtered list while the filter control is hidden.
- ⚪ `features/tenants/components/TenantGate.tsx:7`, `Loaded` is still imported from `features/patients`. It could move to a shared place, as `useClash` did.
- ⚪ `features/tenants/components/RecordPaymentDialog.tsx:22`, the note limit comes from the suspend hook (`DETAILS_MAX`). A shared constant would read better.

## Strengths

- `features/tenants/safety.ts` keeps clash, loss and payment rules as pure functions with focused tests.
- "Save anyway" really does send only this admin's changes, on both forms, and blocks when the plan changed.
- The mock and screen tests cover lost answers, double clicks, ended sessions and a deactivated tenant.
- `allOf` is small, fails closed when empty, and is applied to both the button and the route.

## Test coverage

Good for the safety rules, clashes, losses, the extend check, most payment paths and permissions. Not covered: leaving the page during a payment, what the page history shows after a lost answer, opening a form on cached data, and a plan that changed after the list was loaded. The real API steps in `verify.md` have not been run, so the `ASSUMED:` values remain open.
