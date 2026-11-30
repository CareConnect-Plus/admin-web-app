# Verify: design system & UI foundation · spec 0001 · updated 2026-11-30

_Steps derived from spec 0001 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones. Each slice adds its own section._

## Slice 1: theme foundation

### Commands
- [ ] `yarn lint` → ESLint passes with no a11y errors, then prints "Contrast check: all N pairs pass WCAG 2.2 AA." (42 after slice 1, 44 after slice 2) → AC-2, AC-6, AC-32
- [ ] In `design/contrast-pairs.json`, change the `placeholder` pair's `fg` to `"#D0D5DD"` and run `yarn lint` → fails with "#D0D5DD on background: 1.47 (needs 4.5)"; change it back and it passes → AC-6, AC-2
- [ ] `npx eslint --print-config app/layout.tsx` → 34 `jsx-a11y/*` rules present and the plugin declared only once (no "Cannot redefine plugin" error) → AC-32
- [ ] Search `components/`, `app/` (except `globals.css`), `lib/`, `features/` for hex, `rgb(`, `oklch(`, raw scale classes (`bg-brand-500`, `text-grey-700`) and `bg-[#...]` → no matches → AC-1
- [ ] Search `components/` for `dark:` and for `ring-3`, `ring-[3px]`, `ring-ring/50` → no matches → AC-4, AC-30
- [ ] `yarn build` → succeeds → AC-3, AC-4

### UI / manual
- [ ] Any page: computed `font-family` on `body` starts with "DM Sans"; the Network tab shows only DM Sans font files (no Geist) → AC-3
- [ ] Any page: a class like `bg-red-500` added to an element has no effect → AC-1
- [ ] With the OS in dark mode, the app stays light and native controls (scrollbars, date inputs) stay light → AC-4
- [ ] Render each Button variant (`primary`, `secondary`, `ghost`, `destructive`, `destructive-outline`, `link`) at `sm`, `md`, `lg` → heights 36, 40, 44px; colours, hover, press and disabled match the state table in `docs/design.md` → AC-8
- [ ] An icon only Button without `aria-label` → TypeScript error → AC-8
- [ ] Button with `loading` and a `data-icon="inline-start"` icon → the spinner replaces the icon, the label stays, `aria-busy="true"`; clicking it (or pressing Enter in its form) does nothing → AC-8
- [ ] Button with `ariaDisabled` → disabled look, `aria-disabled="true"`, still reachable with Tab, click does nothing → AC-8
- [ ] Call `notify.success`, `notify.warning`, `notify.error`, `notify.info` → toasts appear top right in a region labelled "Notifications", tinted with the tone icon, title, body and close button → AC-9
- [ ] Fire four toasts → at most 3 visible, older ones stacked behind; hover fans them out → AC-9
- [ ] Success and info close after about 5s; warning and error stay until closed; hovering or focusing a toast pauses its timer → AC-9
- [ ] Error toast has `role="alertdialog"` (assertive); others `role="dialog"` (polite) → AC-9
- [ ] Call `notify.error("Could not save", "Try again")` twice while the first is visible → only one toast → AC-9
- [ ] Tab through buttons, inputs, switch, tabs, a dialog and the calendar → every stop shows a 2px brand outline offset 2px → AC-30
- [ ] Open a dialog with a very long name in the title at 1024px wide → title wraps, dialog fits the viewport → AC-31
- [ ] Turn on reduced motion in the OS → skeleton pulse, spinners and toast slide stop → AC-31
- [ ] `docs/design.md` has the token tables, allowed pairs, type scale, spacing, radius, shadow, layering, component state table, tone meanings and format rules → AC-5

### Value sourcing
- [ ] `formatDate("2026-11-30T13:05:00Z")` → `30 Nov 2026`; `formatTime` → `14:05` (Lagos is UTC+1) → Dates, numbers, money row
- [ ] `toIsoDate("2026-11-30T23:30:00Z")` → `2026-12-01` (the calendar day in Lagos, not UTC) → Dates row
- [ ] `formatActivityTime` for 30 seconds, 2 minutes, 3 hours and 25 hours ago → `Just now`, `2 mins ago`, `3 hrs ago`, full date and time → Dates row
- [ ] `formatNumber(12480)` → `12,480`; `formatMoney(12480)` → `₦12,480.00` → Numbers and money row
- [ ] Toast title and body come only from the `notify` call arguments (no raw server error text) → Toast text row

## Acceptance criteria coverage (slice 1)
- AC-1: commands 4, UI 2 · AC-2: commands 1, 2 · AC-3: command 6, UI 1 · AC-4: commands 5, 6, UI 3
- AC-5: UI last step · AC-6: commands 1, 2 · AC-8: UI 4 to 7 · AC-9: UI 8 to 12
- AC-30: command 5, UI focus step · AC-31: UI dialog and reduced motion steps · AC-32: commands 1, 3

## Slice 2: forms and auth

_There is no app route for these parts yet. Run them on feature 5's sign in screen once it exists, or on a scratch page that renders the sign in example from `docs/design.md` (email, password, remember me, `SubmitButton`), an `OtpField`, and `<DisabledReason reason="No changes yet"><Button>Save changes</Button></DisabledReason>`. Delete the scratch page afterwards._

### UI / manual
- [ ] Press Sign in with both fields empty → both errors show below their inputs, focus lands on Email, a screen reader hears "2 fields need attention" → AC-21, AC-18
- [ ] Inspect the Email input → `aria-invalid="true"`, `aria-required="true"`, `aria-describedby` points at the error text, and its `id` comes from `useId` (not "email") → AC-18, AC-17
- [ ] Enter `not-an-email` plus a password and submit → focus on Email, "1 field needs attention" → AC-21
- [ ] Submit valid values with an `onSubmit` that waits, then press Enter twice more → the button shows the spinner with `aria-busy`, keeps focus, and `onSubmit` runs once → AC-21
- [ ] Make `onSubmit` call `formik.setErrors({ email: "..." })` (the 422 path) → the error shows, focus moves to Email, and the count is announced → AC-21
- [ ] Let browser autofill fill both fields → Sign in is pressable (never greyed out for invalid values) → AC-21
- [ ] Press the eye button in the password field → the value shows, the button reads "Hide password"; press again → hidden, "Show password" → AC-19
- [ ] Click the Remember checkbox, then press Space on it → it ticks and unticks, and `formik.values.remember` follows → AC-17
- [ ] OTP: paste `12a3456` into the first slot → all six slots read 1 2 3 4 5 6 and `onComplete("123456")` fires; typing a letter does nothing → AC-20
- [ ] OTP: inspect → the first slot has `autocomplete="one-time-code"`, every slot has `inputmode="numeric"`, the row is a group named by the label, slots 2 to 6 read "Digit N of 6", and the active slot shows the brand outline → AC-20
- [ ] OTP: Tab out of the row with it empty and submit → the error shows and focus lands on slot 1 → AC-17, AC-21
- [ ] Tab to the DisabledReason button → it takes focus (no extra tab stop before it), has `aria-disabled="true"`, its description reads "No changes yet", and the tooltip appears; Escape closes the tooltip; clicking does nothing → AC-28
- [ ] Hover the DisabledReason button, then move onto the tooltip → it stays open → AC-28
- [ ] `AuthLayout variant="split"` at 1440px → photo with dark overlay, headline and supporting line on the left, form column on the right; at 1023px the photo is gone, at 1024px it is back → AC-29
- [ ] `AuthLayout variant="card"` → the form sits in a centred 528px card with border and shadow → AC-29
- [ ] Either variant → exactly one `main` and one `h1` on the page; the hero photo has `alt=""` → AC-29
- [ ] Tab through a whole form → every stop shows the 2px brand outline straight away (no fade in from black), including the password field's box and the OTP slots → AC-30

### Commands
- [ ] `yarn lint` → passes and prints "Contrast check: all 44 pairs pass WCAG 2.2 AA." (slice 2 added `on-overlay` and the tooltip pair) → AC-2, AC-6, AC-32
- [ ] `yarn build` → succeeds → AC-17 to AC-22, AC-28, AC-29 (types and the static hero import compile)
- [ ] Search `components/form/`, `components/patterns/` for `FormikProvider`, `@base-ui/react/field` and `@base-ui/react/form` → no matches → AC-17

## Acceptance criteria coverage (slice 2)
- AC-17: Formik getters, checkbox `type: "checkbox"`, helpers on OTP, no provider or Base UI Field
- AC-18: label, hint, error, ids, aria attributes, touched rule
- AC-19 (partial): `TextField` addons and password toggle, `CheckboxField`, `OtpField`; the other fields land in slices 3 and 4
- AC-20: OTP paste, digits only, autocomplete, keypad, focus ring, group label, `onComplete`
- AC-21: submit lock, Enter guard, focus first invalid, announcement, 422 path, autofill
- AC-22: controller pattern documented in `docs/design.md` with the sign in example (code lands in feature 5)
- AC-28: DisabledReason focusable, described, tooltip on hover and focus, Escape, no wrapper
- AC-29 (partial): `AuthLayout` split and card; the other page parts land in slice 3

## Slice 3: list screens

_No list screen ships in this slice (the kit is proven on feature 7, the KYC queue). Run these on the first screen that composes `PageHeader`, `SegmentTabs`, `FiltersPopover` and `DataTable` per the worked example in `docs/design.md`, or on a scratch page wired to a mocked React Query list (700ms delay, a failure toggle, an empty toggle)._

### UI / manual

- [ ] Open the list cold → skeleton rows, as many as the page size, region has `aria-busy`, hidden status reads "Loading"; then rows and the status "Showing 10 results" → AC-16
- [ ] Visit `?page=abc&sort=password.asc` → page 1 in the default sort, no error → AC-14
- [ ] Visit `?page=999` on a 4 page list → URL is replaced with `page=4`, label reads "Page 4 of 4" → AC-13, AC-14
- [ ] Click Next → URL `page=2`; previous rows stay visible with the thin bar and `aria-busy` until the new rows land → AC-14, AC-16
- [ ] Page 1 → Previous looks disabled and does nothing; last page → Next likewise; one page or none → the pagination row is gone → AC-13
- [ ] Click a sortable header three times → ascending, descending, back to the default; only the sorted `th` has `aria-sort`; the page resets to 1 each time → AC-11, AC-14
- [ ] Focus the All tab, press ArrowRight → focus moves, URL and data unchanged; press Enter → `tab=active` and `page` removed in one URL change, one fetch → AC-14, AC-15
- [ ] Each tab has `aria-controls` pointing at the one shared tabpanel → AC-15
- [ ] Filters → popover opens seeded from the URL; open the Role select, press Escape → only the select closes; press Escape again → popover closes, focus is back on Filters → AC-15
- [ ] Pick a role and Apply → URL gains `role=…`, page resets, the button reads "Filters, 1 active" (count chip shows 1) → AC-14, AC-15
- [ ] Pick a date range end first, then start, Apply → one param `created=YYYY-MM-DD_YYYY-MM-DD` with the earlier date first; still counts as 1 filter → AC-14, AC-15, AC-19
- [ ] Reset in the popover → filters cleared and applied at once, popover closes → AC-15
- [ ] Owner combobox (async): type 1 character → "Type at least 2 characters to search"; type more → "Searching", then results after about 300ms; pick one → its label stays; Apply → only the id is in the URL → AC-19, AC-14
- [ ] Tick two row checkboxes → the rows do not open; bar reads "2 selected" (`role="status"`); header checkbox is indeterminate → AC-12
- [ ] With rows selected, change page, sort, tab or a filter → selection is empty and the bar is gone → AC-12
- [ ] Tab from a row checkbox onto the row link → the inset focus outline wraps the whole row; Enter opens the detail page; cmd click and middle click open it in a new tab → AC-10, AC-30
- [ ] Make the query fail → inline error panel under the headers with Retry; Retry shows skeletons, then rows → AC-16
- [ ] Return no rows with no filters on the default tab → the empty state (icon, title, text, action) → AC-16
- [ ] Return no rows on a non default tab or with a filter → "No results match these filters"; Clear filters → filters and tab back to default in one URL change → AC-16
- [ ] Narrow the window to 800px → the page does not scroll sideways; the table scrolls inside a focusable region named after the table; long names wrap → AC-31
- [ ] Badges in all five tones, `sm` and `md`, with and without the dot → always a text label; colours match the tone meanings → AC-7
- [ ] `PageHeader` → one `h1`; breadcrumb is a `nav` named "Breadcrumb" with the last item `aria-current="page"` → AC-29
- [ ] `MetricCard` → `12,480` and `₦12,480.00`; `loading` shows a skeleton and "Loading" for screen readers → AC-29
- [ ] `SectionCard` title is an `h2`; `DetailGrid` with an empty value shows "Not provided" in muted text → AC-29

### Value sourcing

- [ ] "Page X of Y": X follows the `page` param (clamped), Y follows `totalPages`; a response with `totalPages: 0` shows no pagination and clamps the URL to page 1
- [ ] Page size: the list request carries `pageSize` (default 10) and the URL never does
- [ ] Next disabled exactly when `page >= totalPages`
- [ ] Filters count: set a multi select with three values and a date range → count reads 2
- [ ] Empty versus no results: flip only the tab (no filters) → no results variant
- [ ] "N selected" counts only rows on the visible page, keyed by `getRowId`
- [ ] Sort: `?sort=lastActivity.desc` sorts by that field; `?sort=email.asc` (not sortable) falls back to the default
- [ ] "Showing N results" equals the rows on the current page (7 on a last page of 7)
- [ ] Badge colour comes from the screen's own status to tone map
- [ ] Dates and money in cells and metric cards come from `lib/format.ts`

### Commands

- [ ] `yarn lint` → passes, contrast check reports every pair passing (now includes `muted-foreground` on `brand-tint`) → AC-2, AC-6, AC-7, AC-32
- [ ] `npx tsc --noEmit` and `yarn build` → succeed → AC-10 to AC-16, AC-19, AC-29
- [ ] Search `components/` for `bg-red-`, `bg-gray-`, `#` colour literals and `dark:` → none → AC-1, AC-4

## Acceptance criteria coverage (slice 3)
- AC-7: `Badge` five tones, two sizes, dot, text required
- AC-10: TanStack manual mode, required `getRowId`, two line cells, stretched row link, controls above it
- AC-11: opt in sort per column, default sort, three step cycle, `aria-sort` on the sorted header only
- AC-12: per page selection, header checkbox states, bulk bar with `role="status"`, clears on view or rows change
- AC-13: Previous, Next, "Page X of Y", hidden at one page or none, page size in the query
- AC-14: `useTableParams` with nuqs, replace history, batched updates, defaults, clamping, prefixes
- AC-15: `SegmentTabs` manual activation and shared panel; `FiltersPopover` seeded from URL, Apply, Reset, count, Escape layering
- AC-16: skeleton, fetching bar, "Showing N results", empty, no results, error with Retry
- AC-19 (partial): `SelectField`, `ComboboxField`, `DateRangeField`; the rest land in slice 4
- AC-29: `PageHeader`, `Breadcrumb`, `MetricCard`, `SectionCard`, `DetailGrid` (with slice 2's `AuthLayout`, now complete)
- AC-31 (table part): sideways scroll region, wrapping names

# Verify: design system & UI foundation, slice 4 (decisions and settings) · spec 0001 · updated 2026-11-30
_Steps come from the acceptance criteria in spec 0001. `/check verify` runs them, and `/test` can lock the durable ones. The kit has no screen yet, so mount each part on a scratch route (or the first real screen that uses it)._

## UI / manual

- [ ] Open a `ConfirmDialog` with the keyboard → focus is on Cancel; Tab cycles Delete, Close, Cancel and never leaves the dialog; Escape closes it and focus returns to the opening button → AC-23
- [ ] `ConfirmDialog` with an `onConfirm` that rejects after about 1s → while it runs the action button shows the spinner with `aria-busy`, Cancel and the X are disabled, and Escape does nothing; after the rejection the dialog stays open and goes back to idle, and the caller's error toast stays until you close it → AC-23, AC-24, AC-9
- [ ] `ConfirmDialog` with an `onConfirm` that resolves → the dialog closes on its own and focus returns to the trigger → AC-24
- [ ] Remove the trigger from the DOM while the dialog is open, then close it → focus lands on the `returnFocusTo` element (the page heading) → AC-23
- [ ] `TypeToConfirmDialog` with phrase `Bright Care Ltd` → focus starts in the input; the action is disabled while it's empty; typing `  bright   CARE ltd ` enables it; Enter submits; the input has `autocomplete="off"` and `spellcheck="false"`; the phrase is shown in code style → AC-25
- [ ] `ReasonDialog` with `min=10 max=50` → focus starts in the textarea; `   123456789   ` keeps the action disabled, the counter reads "9 / 50" and the hint reads "At least 10 characters"; one more character enables it and the status says "Minimum length reached"; pasting 80 characters is cut to 50; two emoji count as 2; `onConfirm` receives the trimmed text → AC-26
- [ ] `ReasonDialog` while idle → an outside click closes it; while pending → an outside click and Escape do nothing → AC-23, AC-26
- [ ] `BlockingDialog` with a `nextStep` → focus starts on Close; there is no destructive button and no X; the next step link closes the dialog and navigates to the internal route → AC-27
- [ ] `TextareaField` with `maxLength=20 showCounter` → input past 20 is cut, and "N / 20" sits to the right of the hint → AC-19
- [ ] `RadioGroupField` → one tab stop, arrow keys move and select and skip disabled options, the group is named by its label (`aria-labelledby`) → AC-17, AC-19
- [ ] `RadioCardField` → clicking anywhere on a card selects it; the checked card has the `primary` border and `brand-tint` fill; keyboard focus draws the outline around the whole card; the description is read through `aria-describedby` → AC-19, AC-30
- [ ] `SwitchField` → clicking the row toggles it; the hint is linked through `aria-describedby`; `helpers.setValue` gets a boolean → AC-17, AC-19
- [ ] Submit an empty form holding a required textarea, a radio group and radio cards → every error shows and focus moves to the first invalid control. When that control is a radio group, focus lands on its checked or first radio, not on the group → AC-18, AC-21
- [ ] Read `docs/design.md` → it has the dialog contract, the per dialog rules, hidden versus disabled, the blocked action rule, the table rules, the URL privacy rule, and the complete forms parts table → AC-5

## Value sourcing

- [ ] Reason limits come from the `min` and `max` props: change them to 5 and 20 and confirm the counter, the hint and the cut all follow → spec Value sourcing "Reason dialog limits"
- [ ] The type to confirm phrase comes from the `phrase` prop: change it and confirm the old phrase no longer matches → "Type to confirm"
- [ ] The toast text comes from the caller: a rejected `onConfirm` shows only the caller's `notify.error` copy, and the dialog adds no toast of its own → "Toast text"

## Commands

- [ ] `npx tsc --noEmit`, `yarn lint` and `yarn build` → all pass, and the contrast check reports every pair passing → AC-2, AC-6, AC-32
- [ ] Search `components/patterns/dialogs` and `components/form` for colour literals, raw scale classes and `dark:` → none found → AC-1, AC-4

## Acceptance criteria coverage (slice 4)
- AC-5: `docs/design.md` finished (dialogs, hidden versus disabled, blocked actions, forms parts table)
- AC-19 (now complete): `TextareaField`, `RadioGroupField`, `RadioCardField`, `SwitchField`
- AC-23: `ConfirmDialog` focus, trap, pending lock, focus return and fallback
- AC-24: resolve closes, reject returns to idle
- AC-25: `TypeToConfirmDialog` matching, Enter, input attributes
- AC-26: `ReasonDialog` counting, cut, min hint and its announcements, trimmed result
- AC-27: `BlockingDialog` with one Close and an optional next step
