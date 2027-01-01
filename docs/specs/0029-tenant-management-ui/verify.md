# Verify: Tenant Management · spec 0029 · updated 2027-01-01

_Steps derived from spec 0029 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run them on the real API (`NEXT_PUBLIC_API_REAL=all`) as a Super Admin. They
change real data on the dev server, so use a test tenant. Deactivating cannot be
undone.

## UI / manual

- [ ] Open `/tenants` → the figures and rows match the backend → AC-2
- [ ] Provision a test tenant → it is Inactive and the invitation email arrives
      → AC-4
- [ ] Provision another with the same subdomain → the error shows under the
      field and the form keeps what was typed → AC-4
- [ ] Change a limit in Subscription configuration, then extend the renewal →
      both appear in Subscription History → AC-6, AC-7
- [ ] Suspend the tenant, then reactivate it → the status changes each time →
      AC-8

## Commands

- [ ] `yarn test features/tenants mocks/handlers/tenants.test.ts` → all pass →
      AC-2 to AC-4, AC-6 to AC-11

## Acceptance-criteria coverage

- By the steps above: AC-2, AC-4, AC-6, AC-7, AC-8 (suspend and reactivate).
- By the tests, on mock data only: AC-3 (the tabs), AC-5, AC-8 (deactivate),
  AC-9, AC-10, AC-11.
- AC-1: the mock API refuses a tenant admin in `mocks/handlers/tenants.test.ts`.
  No step here covers the real API.
