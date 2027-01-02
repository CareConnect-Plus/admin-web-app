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
- [ ] Create a plan with only a name → it saves, and every limit on its card
      reads "No limit" → AC-4
- [ ] Rename a plan that has no limits → it saves at once, and the PUT body
      sends `null` for each limit. On the real API, clear a limit and reload →
      it stays cleared → AC-5
- [ ] On a plan with organisations, lower a limit, put a number on an empty
      limit and switch a feature off → one question lists all three, limits
      first. Cancel keeps the edits, and Save changes sends one PUT → AC-9
- [ ] Raise or clear a limit, or edit a plan with no organisations → it saves
      with no question → AC-9
- [ ] Assign one more organisation in a second tab, then save a loss → the
      question counts the new organisation → AC-9
- [ ] Create " growth PLUS " while "Growth Plus" is archived → it is refused
      beside the Plan Name box and nothing is sent → AC-10
- [ ] Edit a limit on a plan that already shares its name → it saves → AC-10
- [ ] On a plan with no price, choose "Set under billing rates" → Billings opens
      → AC-11
- [ ] Lower a limit in one tab, then save an older copy in another → the clash
      question comes first, then the losses worked out from the newer version →
      AC-9, AC-12
- [ ] Block the answer to an edit, then save again → it counts as saved, with no
      second PUT and no clash question → AC-12
- [ ] Block the answer to a create, then create again → it says it could not
      confirm, keeps what was typed, then refuses the repeated name → AC-13
- [ ] Block `GET /sys/plans` before a create → "Nothing was saved", and nothing
      is sent → AC-10, AC-12
- [ ] Block the first read of the page, then answer it with 403 → the error
      state with Retry, then access denied → AC-14
- [ ] Add an unknown feature key to a plan on the server, then edit it → the key
      shows on the card and is still there after the save → AC-15
- [ ] Compare `PLAN_FEATURES` with the keys the backend team confirmed → they
      match (waits for the backend team) → AC-15

## Commands

- [ ] `npx vitest run features/plans mocks/handlers/plans.test.ts` → all pass →
      AC-1 to AC-15, except the confirmed keys
- [ ] `npx tsc --noEmit` → no errors

## Acceptance criteria coverage

- AC-1: sidebar and tenant portal steps · AC-2: figures and assignment steps ·
  AC-3: tab step · AC-4: create and feature key steps · AC-5: edit, two tabs and
  feature key steps · AC-6: archive and last active steps · AC-7: read only step
  · AC-8: empty step · AC-9: loss, no loss, count and clash steps · AC-10:
  repeated name, shared name and blocked read steps · AC-11: price link step ·
  AC-12: clash, lost edit and blocked read steps · AC-13: lost create step ·
  AC-14: blocked page step · AC-15: unknown key and confirmed keys steps
