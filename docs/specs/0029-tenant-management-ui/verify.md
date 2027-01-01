# Verify: Tenant Management · spec 0029 · updated 2027-01-01

_Steps derived from spec 0029 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run the first two parts on the real API (`NEXT_PUBLIC_API_REAL=all`) as a Super
Admin. They change real data on the dev server, so use a test tenant.
Deactivating cannot be undone, so do it last. Nothing ships before the release
gate passes.

## Release gate, on the real API

- [ ] Compare `usage.maxPatients` and `usage.maxCarers` with the limits just set
      in Subscription configuration → they are the limits in force → AC-15
- [ ] Compare a plan's `features` with what its tenant has → note if core
      features are missing from the plan → AC-6, AC-15
- [ ] Record a payment on a tenant with a renewal date → the date moves on by
      one billing cycle, and Subscription History shows the payment → AC-16,
      AC-17
- [ ] Record a payment on a tenant with no renewal date → note what the API does
      with the date → AC-16
- [ ] Move the tenant to a smaller plan, then to a bigger one → the dialog lists
      the losses the first time only, and the limits that come back are the new
      plan's → AC-6, AC-15
- [ ] Clear the patient limit and save → the limit becomes the plan's → AC-6
- [ ] Provision a test tenant → it is Inactive and the invitation email arrives
      → AC-4
- [ ] Provision another with the same subdomain → it is refused, the error shows
      under the field and the form keeps what was typed → AC-4

## UI / manual

- [ ] Open `/tenants` → the figures and rows match the backend → AC-2
- [ ] Search by part of a name, then by a tenant ID, on the Active tab with a
      plan filter on → only matches show, the URL never holds the text, and the
      clear button brings the list back → AC-12
- [ ] Open the same tenant in two windows. Save a new contact in one, then
      change the name in the other → the dialog asks, and Save anyway keeps both
      → AC-13
- [ ] The same with a plan change in one and a patient limit in the other → only
      Reload is offered → AC-13
- [ ] Extend the renewal in one window while the dialog is open in the other →
      the second sends nothing and shows the new date → AC-7
- [ ] Set a patient limit under the number in use → the hint says so, and the
      dialog asks before saving → AC-14, AC-15
- [ ] Record a payment in one window while the dialog is open in the other → the
      second sends nothing and says it may already be recorded → AC-17
- [ ] In the browser's network tools, go offline just after pressing Record
      Payment → a warning shows, and Record stays blocked until the tick, also
      after closing and opening the dialog → AC-17
- [ ] Set the computer's clock zone to London, just after midnight in Lagos →
      the payment date is the Lagos day, and tomorrow cannot be chosen → AC-16
- [ ] Edit a tenant that has no phone → it saves. Clear a phone it has → it does
      not save → AC-5
- [ ] Suspend the tenant → every other action is still there. Reactivate it →
      the status changes each time → AC-8, AC-18
- [ ] Deactivate it → the button waits for the type, the reason and the name.
      After, there is no Edit and no menu, and `/tenants/edit/<id>` shows that
      the record can no longer change → AC-8, AC-18
- [ ] Sign in with a role that may write tenants but not read plans → there is
      no Provision button, `/tenants/new` is refused, and the plan shows but
      cannot change → AC-4, AC-6

## Commands

- [ ] `yarn test features/tenants features/permissions mocks/handlers/tenants.test.ts`
      → all pass → AC-1 to AC-18

## Acceptance-criteria coverage

- By the steps above: AC-2, AC-4 to AC-8, AC-12 to AC-18.
- By the tests, on mock data only: AC-3 (the tabs), AC-9, AC-10, AC-11.
- AC-1: the mock API refuses a tenant admin in `mocks/handlers/tenants.test.ts`,
  and the route map does in `features/permissions/routes.test.ts`. No step here
  covers the real API.
