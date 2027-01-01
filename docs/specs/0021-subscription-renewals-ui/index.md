# 0021 · Subscription Renewals UI screen

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the platform's renewals page covers. No scope feature names it, and no spec
settles where it sits, what each tab means, what Filters holds, or whether a row
opens anything. The Figma section (`HlaydYbHqVVzmZTPkusjmm`, node `4604:117340`)
draws one screen, filled and empty. Its supporting line promises reminders,
grace periods and extensions, but no control for them is drawn.

## Assumption built on

- One page, `/renewals`, on the platform portal only. It needs
  `SUBSCRIPTION_BILLING.read` and has no write controls.
- "Subscription Renewals" follows "Subscriptions & Billing" in the sidebar, with
  the Figma icon. The rest of the Figma sidebar is not part of this work. "View
  all" on the dashboard's expiry alerts now opens this page.
- Connected on 2027-01-01. The figures come from `GET /sys/renewals/summary` and
  the rows from `GET /sys/renewals`, which takes `tab`, `search`, `page` and
  `size`, and answers soonest renewal first.
- The API decides which rows each tab holds. The contract only names the tabs.
  The mock API assumes Active and Expiring soon read the subscription status,
  and Pending and Overdue read the payment status.
- A search box takes the place of the Figma's Filters button (chosen by
  Oluwaseun Jayeoba, 2027-01-01), because the endpoint has no parameter for plan
  or renewal method. Filters can return once the backend adds them. The search
  is assumed to look at the name and the tenant ID.
- Both reads are asked for again each time the page opens, since payments,
  extensions and suspensions are made on the tenant's own page.
- Rows open nothing, since no detail screen is drawn.
- The fourth card reads "Expired / Suspended". The Figma's "Expire / Suspended"
  is taken as a typing slip.
- Sizes and spacing follow the Figma. Colours, date format and the shared
  buttons follow `docs/design.md`, so Grace period is amber and every Overdue is
  red.

## Code area

- `app/(admin)/renewals/`, `features/renewals/**`
- `mocks/handlers/renewals.ts`, and the `renewals` group in `lib/api/groups.ts`
- `features/shell/nav.ts`, `features/permissions/routes.ts`
- `components/patterns/data-table/data-table.tsx` (`getRowHref` is optional)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: The platform sidebar shows Subscription Renewals to admins with
  `SUBSCRIPTION_BILLING.read`; a tenant admin cannot open the page.
- AC-2: The page shows the four figures and a table of organisation, plan,
  renewal method, renewal date, payment status and subscription status.
- AC-3: Each tab shows only its rows, and changing tab returns to page 1.
- AC-4: Search narrows the tab by name or tenant ID. When nothing matches, Clear
  filters brings every row back.
- AC-5: With no renewals, the Figma empty state shows and the figures read 0.
- AC-6: A missing value reads as not available or not set, never blank.
- Reminders, grace period changes, extensions and payments are not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect subscription renewals` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
