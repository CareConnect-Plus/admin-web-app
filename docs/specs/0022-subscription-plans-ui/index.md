# 0022 · Subscription Plans UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What a subscription plan is and how it changes. Scope feature 16 (Subscription
plan configuration) describes three fixed plans edited as drafts, then
published, with a price on the form and a version history. The Figma section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:117516`) draws something else: any number
of plans, created and edited in one step, with Archive and Restore, no price
field and no versions. The API snapshot agrees with the Figma. No spec settles
which model holds.

## Assumption built on

- The Figma model. No drafts, no Publish, no version history.
- One page, `/plans`, on the platform portal only, which is where Super Admins
  sign in. It needs `SUBSCRIPTION_BILLING.read`; create, edit, archive and
  restore need `SUBSCRIPTION_BILLING.write`. Before this, `/plans` was a tenant
  portal placeholder.
- In the sidebar, "Subscription Plans" takes the wallet icon, and "Subscriptions
  & Billing" becomes "Billings" with the Figma's money icon.
- UI only. Data comes from `features/plans/stubs/`, marked `// STUB:`, in the
  shape of `Plan` and `PlanCards` from the API snapshot, which already lists the
  `/sys/plans` endpoints. Changes last until the page reloads.
- The price is set under billing rates, as the contract says. A new plan shows
  "No price yet". The sheet's supporting line still mentions pricing, as drawn.
- All four boxes are required, as whole numbers of 1 or more. The contract lets
  a limit be empty, meaning no limit, but the Figma has no way to say that. A
  plan that arrives without a limit shows "No limit".
- The feature keys are guesses, since the contract types them as plain strings.
  "Analytics" on a card is taken to be "Advanced Reporting" on the form.
- Archive and Restore ask first, which the Figma does not draw. The last active
  plan cannot be archived (scope feature 16).
- Taken as typing slips: "Subscriptions Plans Management" reads "Subscription
  Plans Management", and the Edit sheet's "Create Plan" button reads "Save
  Changes".
- Sizes and spacing follow the Figma. Colours follow `docs/design.md`.

## Code area

- `app/(admin)/plans/`, `features/plans/**`
- `features/shell/nav.ts`, `features/shell/icons.tsx`,
  `features/permissions/routes.ts`
- `components/patterns/side-sheet.tsx` (`footerClassName`),
  `components/patterns/page/metric-card.tsx` (`price` format), `lib/format.ts`
  (`formatPrice`), `app/globals.css` (`tag-orange`, `tag-blue`)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `SUBSCRIPTION_BILLING.read` sees Subscription
  Plans and can open it. Nobody on the tenant portal can.
- AC-2: The page shows total plans, active plans and monthly recurring revenue,
  then a card for each plan with its price, limits, assigned tenants and
  features, four to a page.
- AC-3: Each tab shows only its plans, and changing tab returns to page 1.
- AC-4: Create Plan stays greyed out until something is typed, and explains any
  missing or wrong value. A created plan shows first under All.
- AC-5: Edit opens with the plan's values. Save Changes stays greyed out until
  something differs.
- AC-6: Archive and Restore ask first, then move the plan between the tabs. The
  last active plan cannot be archived, and the button says why.
- AC-7: Without `SUBSCRIPTION_BILLING.write`, no create, edit, archive or
  restore control shows.
- AC-8: With no plans, the Figma empty state shows and the figures read 0.
- Drafts, Publish, price changes and version history are not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect subscription plan configuration` to deliberate and ratify it. Until
then it stays flagged as an owed decision; it does not block marking the feature
`done`.
