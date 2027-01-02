# Verify: Subscription plan configuration · spec 0022 · updated 2027-01-02

_Steps derived from spec 0022 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. Use a real platform login where you can: the
build was only checked against the mock API._

## UI / manual

- [ ] Sign in as a platform admin with `SUBSCRIPTION_BILLING.read` →
      Subscription Plans shows in the sidebar and `/plans` opens → AC-1
- [ ] Sign in on the tenant portal and open `/plans` → it is refused → AC-1
- [ ] Open `/plans` → the three figures match `GET /sys/plans/summary`, and the
      cards match `GET /sys/plans`, newest first, four to a page → AC-2
- [ ] Assign a plan to a tenant, then come back to `/plans` → the assigned
      tenants and the revenue are up to date → AC-2
- [ ] On page 2, change tab → only that tab's plans show, from page 1 → AC-3
- [ ] Open Create Plan → the button is greyed out until something is typed, and
      a missing or wrong value is explained → AC-4
- [ ] Create a plan from the Archived tab → it shows first under All, with "No
      price yet" → AC-4
- [ ] Edit a plan → the form opens with its values, and Save Changes stays
      greyed out until something differs → AC-5
- [ ] Open the same plan in two tabs, save in one, then in the other → the
      second asks before saving over the first → AC-5
- [ ] Switch each feature on, save, and reload → the API keeps every feature key
      (the keys are guesses) → AC-4, AC-5
- [ ] Archive a plan, then restore it → each asks first, and the plan changes
      tab → AC-6
- [ ] Leave one plan active → its Archive button is blocked and says why → AC-6
- [ ] Sign in without `SUBSCRIPTION_BILLING.write` → no create, edit, archive or
      restore control shows → AC-7
- [ ] With no plans (mock API) → the empty state shows and the figures read 0 →
      AC-8

## Commands

- [ ] `npx vitest run features/plans mocks/handlers/plans.test.ts` → all pass →
      AC-1 to AC-8
- [ ] `npx tsc --noEmit` → no errors

## Acceptance criteria coverage

- AC-1: sidebar and tenant portal steps · AC-2: figures and assignment steps ·
  AC-3: tab step · AC-4: create and feature key steps · AC-5: edit, two tabs and
  feature key steps · AC-6: archive and last active steps · AC-7: read only step
  · AC-8: empty step
