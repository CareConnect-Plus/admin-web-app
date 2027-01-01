# 0029. Tenant Management, the organisations on CareConnect

**Date**: 2027-01-01 **Status**: In Progress

## Summary

Super Admins provision care organisations (tenants) and manage their records,
subscriptions and access. The screens are built and connected to the real API.
This spec confirms that build and adds what is missing: changing a plan,
recording a payment and searching. It also adds checks before the saves that can
hurt a tenant, because one wrong save here reaches a whole organisation.

## Requirements

**User stories**:

- As a Super Admin, I want to provision an organisation and keep its record
  right, so that it can start work and we can reach its contact.
- As a Super Admin, I want to change a tenant's plan, limits, features and
  renewal, and record its payments, so that its access matches what it pays for.
- As a Super Admin, I want to be warned before I take something away from a
  tenant, so that I do not stop its work by accident.
- As an admin who may only view tenants, I want to read them without controls I
  cannot use.

**Acceptance criteria** (the parts marked _new_ or _changed_ are not built yet;
the rest is):

- **AC-1**: A platform admin with `TENANT_MANAGEMENT.read` can open the list and
  a tenant. Nobody on the tenant portal can.
- **AC-2**: The list shows four figures, then the tenants, five to a page, with
  the status tabs and the plan filter kept in the URL. Without
  `SUBSCRIPTION_BILLING.read` the plan filter is hidden.
- **AC-3**: A row opens the tenant, with Overview, Subscription and Renewal
  Details tabs kept in the URL. Renewal Details holds the full Subscription
  History, newest first.
- **AC-4** _(changed)_: Provisioning needs every field, a plan and a free
  subdomain. The new tenant is Inactive until its admin signs in, and a toast
  confirms it. The button and the page need both `TENANT_MANAGEMENT.write` and
  `SUBSCRIPTION_BILLING.read`.
- **AC-5** _(changed)_: Edit Tenant Record needs only the name, the contact's
  name and the contact's email. The type, subdomain and phone may stay empty if
  they were empty, but a filled one cannot be cleared.
- **AC-6** _(changed)_: Subscription Configuration changes the plan, the visit
  hours and patient limits, the dates and the features. Choosing another plan
  puts the limits back to that plan's and updates the features. Without
  `SUBSCRIPTION_BILLING.read` the plan shows but cannot change.
- **AC-7** _(changed)_: Extend Renewal needs a later date and a reason, and
  shows only when a renewal date is set. The renewal date is read again first.
  If it moved, nothing is sent, and the admin sees the new date and decides
  again.
- **AC-8** _(changed)_: Suspending needs a reason, and a suspended tenant can be
  reactivated. Deactivating needs a type, a reason and the tenant's name typed
  in the same dialog.
- **AC-9**: Without `TENANT_MANAGEMENT.write`, no action shows.
- **AC-10**: With no tenants, the Figma empty state shows and the figures
  read 0.
- **AC-11**: An unknown tenant shows the not found page.
- **AC-12** _(new)_: The list can be searched, together with the tab and the
  plan filter. The text never enters the URL.
- **AC-13** _(new)_: Before a record or a subscription is saved, it is read
  again. If someone changed it since the form opened, the admin chooses to
  reload or to save anyway. Saving anyway sends only what this admin changed,
  and keeps the other person's changes everywhere else. In the configuration
  panel, if the other person changed the plan, only Reload is offered. If it
  cannot be read, nothing is saved.
- **AC-14** _(new)_: The patient limit shows how many patients are active now,
  and says so when the limit is lower.
- **AC-15** _(new)_: When a save would take a feature away, or lower a limit
  below current use, a dialog lists each loss and asks first. It also asks when
  a changed limit cannot be compared with use, and says why. The save is still
  allowed. With nothing to report, no dialog shows.
- **AC-16** _(new)_: Record Payment is in the menu of every tenant that is not
  deactivated. It takes a date (today at first, never in the future) and an
  optional note. It shows the current renewal date, and says that recording
  moves it on by one billing cycle.
- **AC-17** _(new)_: A payment is never sent twice without the admin knowing.
  The tenant is read again before sending, and again when the answer is lost.
  The dialog then shows the renewal date and last payment as they are now, and
  says when a payment may already be recorded. After a lost answer, the admin
  must tick that they checked Subscription History before recording again.
  Nothing is ever sent again by itself.
- **AC-18** _(new)_: A suspended tenant keeps every action. A deactivated one is
  read only: no Edit button and no menu, and its edit page says that the record
  can no longer change.

## Decision

**Chosen option**: Option 2, keep what is built and add the missing actions and
the safety pieces.

The Figma stays the model for how the screens look, and the live API for what
they can do. Setting an admin's password stays out for good.

**Implementation skills**: `tanstack-query` · `msw`

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns all data, so there is no migration. Types
come from `lib/api/openapi.json` through `features/tenants/types.ts` and
`features/plans/types.ts`.

| Entity       | Key                        | How many               | Main fields                                                                             |
| ------------ | -------------------------- | ---------------------- | --------------------------------------------------------------------------------------- |
| Tenant       | `id` (`reference` to read) | one per organisation   | name, type, subdomain, contact, plan, `status`, dates, `paymentStatus`, `lastPaymentOn` |
| Detail       | the tenant's `id`          | one per tenant         | who provisioned it, `usage`, and why its status last changed                            |
| Subscription | the tenant's `id`          | one per tenant         | limits, `features` (`planIncludes`, `tenantEnabled`, `available`), `gracePeriodDays`    |
| Event        | `id`                       | many per subscription  | `at`, `event`, `description`, `initiatedBy`                                             |
| Plan         | `code`                     | one per tenant at most | name, fees, limits (none means no limit), `features`, `status` (`ACTIVE` or `ARCHIVED`) |

**State transitions** (the API decides them):

- Inactive → Active, when the tenant's admin first signs in.
- Active or Inactive → Suspended → Active, by Reactivate tenant.
- Any of these → Deactivated, which is final here. The data is kept.

**API surface**: under `/api/v1/admin/sys`, with a bearer token. Reads need
`TENANT_MANAGEMENT.read` and writes `TENANT_MANAGEMENT.write`. Plans need
`SUBSCRIPTION_BILLING.read`.

| Endpoint                        | Method | Key inputs                                                        | Used for                | Key errors                             |
| ------------------------------- | ------ | ----------------------------------------------------------------- | ----------------------- | -------------------------------------- |
| `/tenants/directory`            | GET    | `status`, `plan`, `search` _(new)_, `page` (from 0), `size`       | The list                |                                        |
| `/tenants/summary`              | GET    | none                                                              | The figures             |                                        |
| `/tenants/{id}`                 | GET    | none                                                              | The record, each check  | 404, or 400 for a bad id               |
| `/tenants/{id}`                 | PUT    | name, contact name and email (needed); type, subdomain, phone     | Edit                    | `SUBDOMAIN_IN_USE`                     |
| `/tenants/{id}/subscription`    | GET    | none                                                              | The two tabs, the check |                                        |
| `/tenants/{id}/subscription`    | PUT    | plan code and dates (needed); limits, method, cycle, features off | Configure               |                                        |
| `/tenants/{id}/renewal/extend`  | POST   | `renewalDate`, `reason`                                           | Extend                  | `RENEWAL_NOT_SET`                      |
| `/tenants/{id}/renewal/payment` | POST   | `paidOn`, `note`                                                  | Record Payment _(new)_  | not documented                         |
| `/tenants/{id}/suspend`         | POST   | `reason`, `details`                                               | Suspend                 |                                        |
| `/tenants/{id}/activate`        | POST   | none                                                              | Reactivate              |                                        |
| `/tenants/{id}/deactivate`      | POST   | `type`, `reason`, `details`                                       | Deactivate              |                                        |
| `/tenants/provision`            | POST   | the record and the plan; never `adminPassword`                    | Provision               | a taken subdomain (code not confirmed) |
| `/plans?status=ALL`             | GET    | none                                                              | Filter, plan cards      |                                        |

Not used: `/tenants/{id}/admin-password`.

**Value sourcing** (the new values, and the built ones that are not plain
fields):

| Action          | Value                             | Source                                                                                                                                                                                                         |
| --------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List search     | Matching tenants                  | `search` on the directory call, from the text on the page                                                                                                                                                      |
| Edit check      | What changed                      | The record as it was when the form opened, against a fresh `GET /tenants/{id}`. Compares the six fields the form sends, and `status`                                                                           |
| Configure check | What changed                      | The same, with both the tenant and its subscription. Compares the plan, dates, method, cycle, three limits, which features are switched off, and `status`                                                      |
| Configure       | The plans to choose               | `/plans`, only `ACTIVE` ones with a `code`. The tenant's own plan also shows when it is archived, as the current choice                                                                                        |
| Configure       | Limits after a plan change        | Blank, which means the new plan's. Its value shows in the hint under each field                                                                                                                                |
| Configure       | Features after a plan change      | The new plan's `features`, plus core features. Those already switched off stay off if the new plan has them                                                                                                    |
| Configure       | Core features                     | Features with `planIncludes` today that are missing from the current plan's own `features`. They count as part of every plan. A tenant with no plan has none known, so only the chosen plan's `features` count |
| Configure       | Limits to send                    | What is typed. Left out when blank or equal to the chosen plan's. If the plan cannot be read, sent as shown                                                                                                    |
| Configure       | The carer limit                   | Not on the form. On the same plan it goes back as `maxCarers` came, by the rule above. After a plan change it is left out                                                                                      |
| Configure       | Method and cycle                  | Sent back as they were. This form does not change them                                                                                                                                                         |
| Use hint        | Patients in use                   | `usage.activePatients`, against the typed limit, or the chosen plan's when blank. If that is unknown, only the use shows. Visit hours have no figure in the API, so they get no hint and no warning            |
| Loss dialog     | Features lost                     | `available` in the fresh subscription, and not on after this save                                                                                                                                              |
| Loss dialog     | Limits under use                  | Patients and carers: the limit after this save, against the fresh `usage`. Listed only when it is lower than the limit before                                                                                  |
| Loss dialog     | The limit before this save        | `usage.maxPatients` and `usage.maxCarers`, from the fresh read _(to confirm that they are the limits in force)_. None means no limit                                                                           |
| Loss dialog     | The limit after this save         | What is sent, else the chosen plan's. A plan with no value has no limit. If the plan cannot be read, it is unknown, and the dialog says so when this admin changed that limit                                  |
| Record Payment  | Today, and the latest date        | Today in `Africa/Lagos` (`TIME_ZONE` in `lib/format.ts`)                                                                                                                                                       |
| Record Payment  | Current renewal, last payment     | `renewalDate` and `lastPaymentOn`, read when the dialog opens and then kept. They change only together with a visible warning                                                                                  |
| Record Payment  | How far it moves                  | `billingCycle`, as "one month" or "one year", else "one billing cycle". The new date is never worked out here                                                                                                  |
| Record Payment  | The new renewal date (toast)      | `tenant.renewalDate` in the answer. `tenant` is optional there, so without it the toast confirms the payment with no date                                                                                      |
| Record Payment  | It may already be recorded        | `renewalDate`, `lastPaymentOn` or the newest `events` id differs from the values the dialog kept                                                                                                               |
| Extend Renewal  | The date to compare               | `renewalDate` as the dialog showed it, against a fresh `GET /tenants/{id}`                                                                                                                                     |
| Edit            | An empty type, subdomain or phone | Left out of the request. Never an empty text, and never "+234" alone                                                                                                                                           |
| Provision       | The slug (`organizationSlug`)     | The same text as the subdomain, marked `// ASSUMED:`                                                                                                                                                           |
| Deactivate      | The name to type                  | The tenant's `name`                                                                                                                                                                                            |
| Record          | The web address                   | `subdomain` plus `.careconnect.ng` _(to confirm)_                                                                                                                                                              |

**Key rules**:

- _The opened version._ A form keeps the version it opened with. A refresh in
  the background must not change or clear what the admin is typing. The
  configuration panel does this wrong today, because it resets itself when its
  data changes.
- _Order of a configuration save._ Check the fields, read again, ask about a
  clash, ask about losses, then save. The losses use the fresh answer.
- _Clash dialog._ It is the one from People & Care (`ClashDialog`, `useClash`,
  `readFresh`), moved to a shared place, with its own words here. Reload clears
  what was typed. Only Reload is offered if the tenant is now deactivated, or,
  in the configuration panel, if its plan changed: the limits and switches were
  meant for the old plan.
- _Save anyway._ Fields this admin did not change take their fresh values, on
  both forms. Where both changed the same field, this admin's wins.
- _A plan that cannot be matched._ If the tenant has a plan that is not in
  `/plans`, its features cannot be compared. The plan then shows but cannot
  change, and the panel says why.
- _No plan, or no plan access._ A tenant with no plan must be given one before
  the panel can save. Without plan access there is none to choose, so the panel
  says so and hides Save. Today the save does nothing and says nothing.
- _Going back to the first plan._ It brings back the limits and features the
  form opened with.
- _Loss dialog._ A warning `ConfirmDialog` with the two lists and "Save
  changes". Cancel goes back to the form with nothing lost.
- _Payment check before sending._ Read the tenant and its subscription again. If
  they differ from what the dialog kept, nothing is sent. The dialog shows the
  new values and a warning, and the admin decides again. If the read fails,
  nothing is sent and the dialog says so. If the tenant is now deactivated,
  Record goes away and the dialog says why.
- _Payment answer lost._ This means a network failure, a timeout or any 5xx
  (server error). Read both again, then say one of three things. Changed: "This
  payment may already be recorded." Not changed: "We could not confirm this
  payment. Check Subscription History before you try again." Cannot be read: "We
  could not check whether this payment was recorded." The dialog stays open with
  what was typed.
- _Recording after a lost answer._ Record stays blocked until the admin ticks "I
  checked Subscription History". The warning and the tick come back if the
  dialog is closed and opened again. They are kept in memory for that tenant
  until a payment succeeds or the portal is reloaded.
- _Extend check._ If the renewal date moved, nothing is sent. The dialog shows
  the new date and clears a chosen date that is no longer later. If the read
  fails, nothing is sent and the dialog says so.
- _Payment refused._ On any 4xx, the server's message shows and the dialog stays
  open.
- _Payment with no renewal date._ The dialog says "No renewal date is set" and
  makes no promise about moving it.
- _Payment and status._ Recording a payment never reactivates a tenant.
- _Typed name._ It matches as `TypeToConfirmDialog` does: ends trimmed, inner
  spaces collapsed, case ignored. Share that match, do not copy it.
- _Phone numbers._ Ten digits after +234. An unchanged number is accepted and
  sent back exactly as it came.
- _Needs both._ `PermissionCheck` and the route entries gain `allOf`, beside
  `anyOf`. An empty `allOf` is always false.
- _Search._ Same as Visits and People & Care: 300 ms after typing, back to page
  1, at most 100 characters, and its own "no match" state with a clear button.
- _Provisioning answer lost._ The subdomain should then be taken, so a second
  try should be refused. The API does not promise this, so step 11 must prove
  it. Until then the message asks the admin to look for the tenant in the list
  first.
- _Invitation link._ `devInviteLink` comes back on dev only. Never show it.
- _Lengths._ The contract gives no limits. Names stop at 100 characters, and
  details and notes at 500, marked `// ASSUMED:`.

**Security model** (Nigeria Data Protection Act, NDPA; contact names, emails and
phone numbers are personal data):

- The server enforces permissions. The portal only hides controls.
- Everything here is on the platform portal only. A custom platform role with
  these permissions gets in too.
- Names, search text, contact details and payment notes never go into the URL or
  logs. Tenant ids may be in the URL.
- The checks before saving are a safety net. Between the check and the save
  there is a short gap that only the server can close.
- The server should keep an audit trail of every change. Subscription History
  shows part of it. This portal cannot prove the rest.

**Configuration required**: none new.

**Critical test scenarios**:

- Another admin changes the record while the form is open: the dialog asks.
  Reload shows their version, verifies **AC-13**
- Another admin changes the plan while I change a limit: only Reload is offered,
  verifies **AC-13**
- Another admin records a payment while I change the patient limit: Save anyway
  sends my limit and the moved renewal date, verifies **AC-13**
- The window gets focus and fresh data arrives while I type a limit: my text
  stays, and saving still finds the clash, verifies **AC-13**
- The check cannot read the tenant: nothing is saved, verifies **AC-13**
- A smaller plan drops a feature and has fewer carer seats than are in use: the
  dialog lists both, and saving sends the plan with no limits, verifies
  **AC-15**, **AC-6**
- Raising a limit, or switching a feature on, shows no dialog, verifies
  **AC-15**
- An admin without plan access clears the patient limit: the dialog says the new
  limit is not known, verifies **AC-15**
- The payment is recorded but the answer times out: the dialog shows the moved
  date and says it may be recorded, and one request was sent, verifies **AC-17**
- Another admin records the payment first, and my window then refreshes by
  itself: pressing Record sends nothing and shows the new date, verifies
  **AC-17**
- After a lost answer, Record stays blocked until the tick, also after closing
  and opening the dialog, verifies **AC-17**
- A payment moves the renewal date past the one I chose in Extend: nothing is
  sent, verifies **AC-7**
- At 00:30 in Lagos, still the day before in London: today is the Lagos day and
  tomorrow cannot be chosen, verifies **AC-16**
- Deactivate stays blocked until the type, reason and name are all there,
  verifies **AC-8**
- A deactivated tenant's edit page, opened by its URL, has no form, verifies
  **AC-18**
- An admin with write but no plan access sees no Provision button, and
  `/tenants/new` is refused, verifies **AC-4**
- An old record with no phone saves, and the request has no phone in it.
  Clearing a phone it had does not save, verifies **AC-5**
- A read only admin sees no action, and a tenant admin is refused, verifies
  **AC-9**, **AC-1**

## Build plan

The screens exist, so each step is one small strand through API call, mock,
screen and test. What protects a tenant comes before new actions.

1. Run the steps in [verify.md](verify.md) on the real API with a test tenant,
   and correct what it answers differently. Note whether `usage` holds the
   limits in force, and whether a plan's `features` has the core ones. Steps 4
   and 5 need those two answers, satisfies **AC-1** to **AC-4**, **AC-6** to
   **AC-8**, **AC-10**, **AC-11**
2. Typed name on Deactivate, and read only once deactivated, satisfies **AC-8**,
   **AC-18**
3. Keep the opened version in both forms. Move the clash pieces to a shared
   place, check before each save, and send only this admin's changes. Add the
   check to Extend Renewal, satisfies **AC-13**, **AC-7**
4. Use hint and loss dialog, for limits and switches, satisfies **AC-14**,
   **AC-15**
5. Plan change in the panel, with the limit rules and the tenant that has no
   plan. Losses now cover plans too, satisfies **AC-6**, **AC-15**
6. Record Payment: call, mock, dialog and menu item, with the check before
   sending, the three lost answer messages and the tick, satisfies **AC-16**,
   **AC-17**
7. `allOf` in the permission check, then Provision behind both permissions. Keep
   `/tenants/new` in `ROUTE_PERMISSIONS`, satisfies **AC-4**, **AC-9**
8. Needed fields on edit, satisfies **AC-5**
9. Search box on the list, and in the mock, satisfies **AC-12**
10. Update `verify.md` for the new and changed criteria, then run the full
    checks on mocks, satisfies **AC-1** to **AC-18**
11. Release gate: run the updated `verify.md` on the real API with a test
    tenant. Nothing ships before these pass: a payment with and without a
    renewal date, whether a payment adds a history event, a plan change up and
    down, which limits come back, and provisioning the same subdomain twice,
    satisfies **AC-4**, **AC-6**, **AC-15** to **AC-17**

## Code area

- `features/tenants/**`, `app/(admin)/tenants/**`, `features/plans/api/**`,
  `features/plans/hooks/usePlans.ts`
- `mocks/handlers/tenants.ts`, `mocks/handlers/plans.ts`,
  `mocks/fixtures/tenants.ts`, `lib/api/groups.ts`
- `features/permissions/` (`types.ts`, `can.ts`, `routes.ts`)
- `features/patients/hooks/useClash.ts`,
  `features/patients/components/ClashDialog.tsx` (to be shared)
- `components/patterns/dialogs/type-to-confirm-dialog.tsx` (the name match)

## Consequences

**Positive**:

- Taking something away from a tenant is always a choice, never a surprise.
- A lost answer no longer invites a second payment.
- Two admins changing different things no longer undo each other.
- Plans can change without help from the backend team.

**Negative / tradeoffs**:

- Two saves in the same second can still overwrite each other, and two payments
  sent together can still both count. Only the server can prevent that.
- Most saves make one or two extra requests, and a poor connection blocks them.
- The carer limit cannot be seen or set in the panel, though a plan change
  alters it.
- A limit set on purpose to the plan's number follows the plan from then on.
- Plan changes, Record Payment, search, the typed name and the new dialogs are
  not in the Figma.
- If an invitation expires, this portal cannot send another.

**Neutral**:

- `allOf` becomes available to every page.
- The clash pieces become shared, so People & Care imports them from a new
  place.

## Follow-up

Questions and requests for the backend team:

- [ ] Are the limits returned the tenant's own, or the plan's? Does leaving any
      of the three out, and not only `visitHoursCap`, go back to the plan's?
- [ ] Refuse a save made from an old version (a version check), and refuse a
      repeated payment (an idempotency key, one id per attempt).
- [ ] Add an endpoint to send a tenant's invitation again.
- [ ] What does a payment do when no renewal date or billing cycle is set?
- [ ] What happens to a tenant whose limit falls below its use, and how is a
      plan change in the middle of a cycle billed?
- [ ] Confirm the feature keys, and whether a plan's `features` includes the
      core ones.
- [ ] Confirm that `subdomain` is the first part only, and that the ending is
      `.careconnect.ng`.
- [ ] Confirm the codes for a taken subdomain on provisioning, and for an
      unknown or badly formed tenant id. Confirm that a subdomain and a slug can
      each belong to one tenant only.
- [ ] Confirm that `usage.maxPatients` and `usage.maxCarers` are the limits in
      force, and that each payment adds a history event.
- [ ] Add a kind and a status to subscription events, and return the expiry
      notice days, if the screens should show them as drawn.
- [ ] Confirm the audit trail covers every change here.

Others:

- [ ] Ask the designer to review what differs from the Figma.
- [ ] Agree the real reasons for extending, suspending and deactivating. Today's
      lists are placeholders.
