# 0014 · Reports module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Reports section contains, and how each of its screens behaves. The
scope plans Compliance reports (feature 30: generate one of 7 FRD report types
for a date range, then download) and Analytics dashboards (feature 31, needs a
decision), and the sidebar today has a Reports section with Reports and
Analytics placeholder pages. The Figma Reports section
(`HlaydYbHqVVzmZTPkusjmm`, node `4458:36330`) instead designs two pages:
Satisfaction Rating Analytics, and Operational & Care Delivery Reports with five
report types. No spec settles which structure is right, what each figure means
or how it is computed, or who may see and export each report. The reporting
endpoints do not exist yet.

## Assumption built on

- The Figma Reports section is the structure. Reports in the tenant sidebar
  becomes an expanding group like Finance and Settings (same Figma "icon /
  bar-chart-v"), listing Satisfaction rating (`/reports/satisfaction`) and
  Operational & care (`/reports/operational`). `/reports` redirects to
  Satisfaction rating. The Analytics placeholder page leaves the sidebar and its
  page is removed, since Figma has no Analytics item; feature 31 brings it back
  when it is designed.
- Every `/reports/*` page needs `REPORTS_ANALYTICS.read` (the existing route
  entry). Export CSV is a read action, so it is not wrapped in `<Can>`, as on
  Financial reports (spec 0010).
- Satisfaction rating: the date range is a segmented control (Last 7 days, Last
  30 days default, Last quarter, Custom). Custom shows a date range picker
  beside the control. "Filter by" offers Carer rating only (`ASSUMED:` Figma
  shows no other option). Three metric cards: Organization average rating (with
  the change against the prior period), Rated visits covered (with the unrated
  or skipped count) and Low rated visits. A line chart shows the average rating
  per day. The Carer Rating Overview table has All ratings and Low rated views,
  5 rows a page, and a View visit link on rows with a low rated visit. View
  visit opens that visit in Visits (`/visits?visit=ID`, the Visits placeholder
  today, `// STUB:` until the visit detail page exists) and shows only to admins
  with `VISITS_OPERATIONS.read`.
- Low rated means a rating below 3 stars (`ASSUMED:`). The Low rated view lists
  carers with at least one low rated visit in the range (Figma shows View visit
  only on those rows). A carer with no ratings shows "No ratings yet" with a
  dash and is left out of the averages. The rating stub has data for the last
  180 days, so an older custom range shows the empty states.
- The third card's Figma supporting line ("Disbursed to verified carer bank
  accounts") is copied from a finance card and does not describe low rated
  visits; the build says "Rated below 3 stars" instead.
- Operational & care: the report type is a segmented control (Visit summary
  default, Carer activity, Patient outcomes, Missed visits, Incident summary).
  Date Range is a select (Weekly, Monthly default, Quarterly), as on Financial
  reports. Each report shows its four Figma metric cards and its titled table, 5
  rows a page, and an empty state when the period has no rows. Export CSV
  downloads the active report's rows for the chosen period.
- The choices (range, filter, tab, report type, period) live in the URL, so a
  refresh or a shared link opens the same view.
- UI only. Every figure, row and point comes from a typed stub module in
  `features/reports/stubs/` with each value marked `// STUB:`. Each page also
  has an empty variant reachable from the stub (a period with no data), to show
  the Figma empty states.
- The Missed visits log is the missed rows of the Visit summary, so the two
  reports always agree. Export CSV on a report with no rows shows an info toast
  instead of downloading an empty file.
- Layout, spacing and copy follow the Figma frames; type sizes, colours, dates
  and statuses follow `docs/design.md`, as in specs 0010 to 0012 (times as 24
  hour "08:00–09:00", dates as "27 Nov 2026"). Status tones follow the design.md
  tone meanings: Completed, Stable and Closed are success; Late, Needs review
  and Under review are warning; Missed and High severity are danger; Improving
  and Low severity are info. Figma writes "improving" in lower case on one row;
  the build uses "Improving".
- The rating stars use the Figma amber (`#EF9B0A`), added as the `--rating`
  token. Every star row also shows its number, so the stars are not the only
  carrier of the value.
- The Incident summary Figma row two repeats a visit ID and a duration in the
  Incident ID and Category columns; the stub gives it a real incident ID and
  category.

## Code area

- `app/(admin)/reports/**` (and removing `app/(admin)/analytics/page.tsx`)
- `features/reports/**`
- `features/shell/nav.ts` (the Reports group)
- `components/patterns/report-table.tsx` (the finance report table, moved to be
  shared, with optional `toolbar` and `empty` slots), `lib/csv.ts` (the finance
  CSV helper, moved to be shared) and `app/globals.css` (the `--rating` and
  `--rating-track` tokens)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- The sidebar Reports group expands to Satisfaction rating and Operational &
  care, and highlights the open page.
- Satisfaction rating renders its Figma frames: the filter bar, the three metric
  cards, the trend chart, the Carer Rating Overview with All ratings and Low
  rated, pagination, and both empty states ("No data available", "No report
  available").
- Changing the date range changes every figure, the chart and the table.
- Operational & care renders each of the five report types with its metric
  cards, table, statuses and pagination, and the empty state for a period with
  no rows.
- Export CSV downloads the active report.
- Scope features 30 and 31 are not covered by this. Reconcile them with this
  structure.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect reports module` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
