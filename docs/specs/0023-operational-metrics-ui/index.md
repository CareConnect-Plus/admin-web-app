# 0023 · Operational metrics UI

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

Who may open the cross tenant metrics, what each Date Range choice covers, and
what the figures are compared with. The Figma Operational Metrics section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:119221`) draws only the Monthly view, once
with data and once empty. Scope feature 31 (Analytics dashboards) describes a
wider set of dashboards and does not settle this page.

## Assumption built on

- The Figma section is the model. One page, `/metrics`, titled "Operational
  Metrics" in the sidebar, between Platform Monitoring and Audit Logs.
- Super Admin only, as asked. The app gates pages by portal and permission, not
  by role name, so this is the platform portal plus `PLATFORM_MONITORING.read`
  (the contract lists the endpoints under Platform Monitoring). A custom
  platform role given that permission can open it too; no tenant admin ever can.
- UI only: nothing calls the API. The contract snapshot already describes
  `/api/v1/admin/sys/metrics` and its export, so the types in
  `features/metrics/types.ts` come from it and the figures come from
  `features/metrics/stubs/`, marked `// STUB:`.
- Daily is today, Weekly is the last 7 days, Monthly is this calendar month so
  far, and Custom is a picked range of at most 2 years (the contract's limit),
  starting from the range on screen. The choice lives in the URL.
- Each figure is compared with the same number of days before, as the contract
  says. Labels that say "month" in the Figma change with the range.
- The trend shows one bar a day for up to 10 days, one a week for up to 10
  weeks, then one a month. Inside a calendar month the bars are Week 1 to Week
  4, as drawn, and Week 4 runs from the 22nd to the month's end.
- The trend's scale has even steps. The Figma's (0, 500, 800, 1,100, 1,500,
  2,000) are uneven, which would make bar heights misleading.
- In Tenant Growth & Mix, a bar is the count's share of every organization
  (active, suspended and deactivated). Newly added organizations are counted
  inside those three.
- Adoption is the share of a plan's active organizations that used a feature.
- Export CSV downloads the figures on screen.

## Code area

- `features/metrics/` and `app/(admin)/metrics/`
- `features/permissions/routes.ts`, `features/shell/nav.ts`
- `features/reports/lib/period.ts` (`customWindow`, moved out of the
  Satisfaction screen)
- `app/globals.css` (the `meter-*` tokens)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `PLATFORM_MONITORING.read` sees Operational
  Metrics and can open it. Nobody on the tenant portal can.
- AC-2: Six headline figures show their value, change and supporting line.
- AC-3: Daily, Weekly, Monthly and Custom change every figure, and survive a
  reload.
- AC-4: Visits Completed Trend plots completed visits for the range, and every
  bar's value is available on hover and to screen readers.
- AC-5: Tenant Growth & Mix shows active, newly added, suspended and deactivated
  organizations.
- AC-6: Feature Adoption Rates shows each feature's share for each plan.
- AC-7: With no data, the figures read 0 and each panel shows its own empty
  state.
- AC-8: Export CSV downloads the figures on screen.
- AC-9: No tenant is named anywhere on the page.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect operational metrics` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
