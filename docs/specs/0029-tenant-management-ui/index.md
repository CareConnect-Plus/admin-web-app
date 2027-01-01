# 0029 · Tenant Management UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How Super Admins provision and manage the organisations on CareConnect. No scope
row and no spec covers it. The Figma section (`HlaydYbHqVVzmZTPkusjmm`, node
`4604:117912`) draws the screens, and the API snapshot describes the endpoints
under `/sys/tenants`. Neither settles the rules below.

## Assumption built on

- It lives at `/tenants`, `/tenants/[tenantId]`, `/tenants/new` and
  `/tenants/edit/[tenantId]`, on the platform portal only, which is where Super
  Admins sign in. Reading needs `TENANT_MANAGEMENT.read`. The two forms and
  every action need `TENANT_MANAGEMENT.write`. A custom platform role given
  those permissions would get in too, as on `/plans` and `/billing`.
- UI only. Data comes from `features/tenants/stubs/`, marked `// STUB:`, in the
  shape of the wire schemas. Changes last until the page reloads.
- The Figma's two list frames disagree on the tabs, so the list has all four
  statuses. Filters holds the plan, the only other filter the contract takes
  besides a search.
- A new tenant is Inactive until its admin signs in, as the contract says.
- Every field of the provision form is needed. The slug sent is the subdomain.
- The subdomain ends in `.careconnect.ng`. The Figma's form says
  `.careconnect.com`, and its list and detail say `.careconnect.ng`.
- Phone numbers are Nigerian: ten digits after +234.
- Subscription Configuration shows the plan but does not change it, as drawn.
  The contract can change it. A feature outside the plan cannot be switched on.
- The switches on the Subscription tab only show a state.
- A renewal only moves later, and never into the past.
- The reasons for extending, suspending and deactivating are placeholders. The
  Figma shows one of each, and the contract takes any text.
- Deactivating uses the form the Figma draws. `docs/design.md` names it as a
  case for typing a name to confirm, so this is a choice to settle.
- Deactivating cannot be undone, so a deactivated tenant has no menu. Its record
  can still be edited.
- The contract has one list of subscription events with no kind and no status.
  The Figma draws two lists and a Status column, so both fields are assumed.
- Expiry notifications go out 14, 7 and 1 days before. Not in the contract.
- Not drawn in the Figma: the Edit Tenant Record form, Reactivate tenant for a
  suspended one, the card saying why a tenant was suspended or deactivated, and
  the toasts for saving a configuration, extending, editing and reactivating.
- Taken as slips in the Figma: "Fullame" and "Fullname", "Enter first name" for
  the organisation's name, "Includes up 100", plan limits that repeat between
  plans, one tenant with two IDs and two plans, and the 7 day reminder listed
  twice.
- Sizes and spacing follow the Figma. Colours, badge tones and date format
  follow `docs/design.md`. People show initials, because the contract has no
  photo.

### Connected to the API (2027-01-01)

Settled by Oluwaseun Jayeoba during /develop. Where these differ from the list
above, these win.

- The screens use the real `/sys/tenants` endpoints, through the `tenants` API
  group. Plans come from `GET /sys/plans`, through the `plans` group. Both are
  mocked unless `NEXT_PUBLIC_API_REAL` names them or is `all`.
- The contract has one list of subscription events, so Renewal Details shows all
  of it as Subscription History, with no Status column. The configuration log on
  the Subscription tab is removed.
- Expiry notification days are removed, because no endpoint returns them.
- Recording a payment and setting an admin's password stay out.
- Plans need `SUBSCRIPTION_BILLING.read`. Without it, the plan filter is hidden
  and the provision form says why no plan can be chosen.
- A limit left blank is not sent, so the plan's limit applies.
- Still to confirm with the backend: that `subdomain` is the first part only,
  the `.careconnect.ng` ending, the feature keys, the code provisioning answers
  for a taken subdomain, and whether the limits returned are the tenant's own or
  the plan's. If they are the plan's, saving the form fixes them on the tenant.

## Code area

- `features/tenants/**`, `app/(admin)/tenants/**`
- `features/plans/api/**`, `mocks/handlers/tenants.ts`,
  `mocks/handlers/plans.ts`
- `features/permissions/routes.ts` (the two form pages)
- Shares the plan stubs, renewal labels and dashboard rows of their features.

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `TENANT_MANAGEMENT.read` can open the list and a
  tenant. Nobody on the tenant portal can.
- AC-2: The list shows four figures, then the tenants, five to a page, with the
  status tabs and the plan filter kept in the URL.
- AC-3: A row opens the tenant, with Overview, Subscription and Renewal Details
  tabs kept in the URL.
- AC-4: Provisioning needs every field and a free subdomain, then puts the new
  tenant first in the list and confirms with a toast.
- AC-5: Edit Tenant Record changes the organisation and its primary contact.
- AC-6: Subscription Configuration changes the limits, dates and features, and
  logs each change.
- AC-7: Extend Renewal needs a later date and a reason, and logs an event.
- AC-8: Suspending needs a reason, and a suspended tenant can be reactivated.
  Deactivating needs a type and a reason, and leaves no menu.
- AC-9: Without `TENANT_MANAGEMENT.write`, no action shows.
- AC-10: With no tenants, the Figma empty state shows and the figures read 0.
- AC-11: An unknown tenant shows the not found page.
- Recording a payment and setting an admin's password are in the contract, not
  in the Figma, and are not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect tenant management` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
