# 0001. Design system and UI foundation for the admin portal

**Date**: 2026-11-30
**Status**: In Progress

## Summary

This spec turns the CareConnect Figma file into one shared visual language and a kit of admin patterns, so about 30 screens across both portals (the care organisation's Tenant portal and the Platform admin console) look and behave the same. We keep the shadcn components on Base UI that already exist, swap their neutral default theme for the CareConnect brand through a two layer token setup, and add the missing admin patterns: data table, form fields wired to Formik, dialogs, badges, and empty, loading and error states. Where a Figma colour fails WCAG 2.2 AA contrast, text, borders and meaningful icons use a darker step of the same colour, and a small script checks every colour pair on each lint run. Every later feature builds its screens from this kit and from `docs/design.md`.

## Requirements

**User stories**:
- As an admin, I want every screen to look and behave the same so that I learn the portal once and do not make mistakes on unfamiliar screens.
- As an admin who uses a keyboard or a screen reader, I want every control reachable, labelled and visibly focused so that I can do my whole job without a mouse.
- As an admin working a long queue, I want my page, sort, tab and filters kept when I open a record and come back, or refresh, so that I never lose my place.
- As an admin about to do something risky or irreversible, I want a clear confirmation, and for the riskiest actions a typed confirmation, so that I do not act on autopilot.
- As the developer building features 5 to 33, I want ready made, documented parts so that I build screens instead of restyling primitives.

**Acceptance criteria** (the contract):

*Tokens, type and theme*
- **AC-1**: `app/globals.css` defines a raw palette layer and a semantic layer exactly as in the token tables below. Every shadcn variable points at the raw palette, and the status tokens generate the classes `text-<tone>`, `bg-<tone>-tint` and `border-<tone>-border` for the five tones. Tailwind's default colour palette is reset (`--color-*: initial`), so classes like `bg-red-500` do not exist. Features and components use semantic token classes only; raw scale classes (`bg-brand-500`) and colour literals (hex, rgb, oklch, or arbitrary values like `bg-[#fff]`) appear nowhere outside `app/globals.css`.
- **AC-2**: Every text and background pair in the allowed pairs table meets WCAG 2.2 AA (4.5:1 normal text; 3:1 for text at least 24px, or at least 18.66px bold). Input, checkbox and radio borders, meaningful icons, the selected radio card border and the focus ring meet 3:1 against their background. The 500 steps of brand, teal, warning and danger are decoration only (tints, the active nav bar, illustrations) and never carry meaning alone. The one exception is the sidebar nav icon colour `sidebar-icon` (about 2.9:1, spec 0004): those icons are decorative, always beside a label, so they are not meaningful icons under this rule.
- **AC-3**: DM Sans is loaded through `next/font/google` (weights 400, 500, 600, 700, `display: "swap"`, subset `latin`) under the CSS variable `--font-dm-sans`, and `@theme inline` maps `--font-sans: var(--font-dm-sans)`. It is the only font file the app loads. Geist and Geist Mono are removed, and `font-mono` falls back to the system monospace stack.
- **AC-4**: The app is light mode only. The `.dark` block and the `@custom-variant dark` line are removed, no `dark:` class remains in `components/`, and `:root` sets `color-scheme: light` so native controls stay light.
- **AC-5**: `docs/design.md` exists and records the token tables, the allowed pairs, the type scale, spacing, radius, shadow and layering scale, the component state table, the tone meanings, the format rules, and the usage rules in this spec (hidden versus disabled, tooltip versus blocking dialog, the form pattern, the table state rules, no personal data in URLs).
- **AC-6**: `scripts/check-contrast.mjs` reads the allowed pairs (from a small JSON file, `design/contrast-pairs.json`, kept in step with `globals.css`), computes each pair's WCAG ratio, and fails when a pair falls below its required minimum. `yarn lint` runs it, and it passes.

*Feedback and status*
- **AC-7**: `Badge` supports exactly five tones (`success`, `warning`, `danger`, `info`, `neutral`), an optional decorative dot, and two sizes (`sm` 22px, `md` 26px). It always shows a text label, so tone never relies on colour alone. Every tone's text passes AA on its tint.
- **AC-8**: `Button` supports the variants `primary`, `secondary` (white with grey border), `ghost`, `destructive` (solid), `destructive-outline` and `link`, with the default, hover, active and disabled values from the component state table. Sizes are `sm` (36px, padding 12px), `md` (40px, padding 14px, default) and `lg` (44px, padding 16px), with a 6px gap. Icon only buttons are square at the same heights and require an `aria-label`. A `loading` prop replaces the leading icon with a spinner (the label stays, so the width does not jump), sets `aria-busy`, and blocks clicks. An `ariaDisabled` prop sets `aria-disabled="true"`, keeps the button focusable, applies the disabled look, and ignores clicks.
- **AC-9**: Toasts appear top right in a labelled viewport ("Notifications"), styled as the Figma alert (tone icon at the 700 step, title, optional body, close button), in all five tones. At most 3 toasts are visible; older ones stack behind. Success and info toasts close after 5 seconds; warning and error toasts stay until closed. Timers pause on hover and focus. Error toasts are announced assertively, the rest politely. A second toast with the same title and body while the first is visible is not added. `lib/notify.ts` is a client module exposing `notify.success | error | warning | info(title, body?)`.

*Data table*
- **AC-10**: `DataTable` uses TanStack Table in manual mode (`manualPagination`, `manualSorting`) and keys rows with a required `getRowId`. It renders columns from a typed column list and supports two line cells (primary text plus secondary text). The whole row opens the record's detail page through a stretched link: the primary cell holds a real `<a>` whose clickable area covers the row, so Tab, Enter, cmd click and middle click all work. Only the primary text sits inside the link. Checkboxes and other controls in the row sit above the stretched area and never open the row.
- **AC-11**: Sorting is opt in per column through the column definition (`enableSorting: true`), which is the only source of truth. A table may declare a `defaultSort`. A sortable header is a button that cycles ascending, descending, then back to the default (or none if there is no default), and only the sorted column's header carries `aria-sort`.
- **AC-12**: Row selection is opt in per table. It adds a checkbox column with a header checkbox for the visible page (checked, unchecked, indeterminate; disabled when the page has no rows or is loading) and a bulk action bar above the table. The bar shows "N selected" in a `role="status"` element plus the actions the screen passes in. Selection clears when the page, sort, tab or filters change, and whenever the rows returned by the query change.
- **AC-13**: Pagination matches the Figma: Previous and Next buttons plus "Page X of Y". Previous is disabled on page 1, Next on the last page. When `totalPages` is 0 the label reads "Page 1 of 1", and the pagination row is hidden when there is one page or none. The default page size is 10, and `pageSize` is sent to the API as part of the query, not stored in the URL.
- **AC-14**: Page, sort, segment tab and filter values live in the URL search params through `nuqs`, using `history: "replace"` and updating related params in one batch (changing a filter and resetting the page is a single URL change and a single fetch). Refreshing the page, opening a shared link, or leaving to a detail page and coming back restores the same view. Changing the tab, a filter or the sort resets the page to 1. A missing or invalid param falls back to its default; a page above `totalPages`, or below 1, is clamped once `totalPages` is known and the URL is replaced. A table can take a `paramPrefix` so two tables on one page do not collide.
- **AC-15**: `SegmentTabs` renders the All / Active / Inactive control as an accessible tab list with arrow key movement and manual activation (Enter or Space selects, so arrow keys do not fire fetches). All tabs control one shared panel that holds the table. The `Filters` button opens a popover holding a small Formik form seeded from the URL. Apply writes the values to the URL. Reset restores the defaults and applies them at once. The button shows the number of active filters, where each filter counts once whatever its value (a date range or a multi select counts as 1). Escape closes the popover (or only the inner select or calendar if one is open) and returns focus to the button.
- **AC-16**: Every data region has three states besides data. First load shows skeleton rows or cards shaped like the content (as many rows as the page size), with `aria-busy` and a visually hidden "Loading" status. Later fetches (page, sort, filter changes) keep the previous rows visible (`placeholderData: keepPreviousData`) with a thin progress bar and `aria-busy`. After each load a polite status says "Showing N results". Empty shows the Figma empty state (icon, title, text, optional action). When filters are active or the tab is not the default, a "no results" variant shows instead, with a Clear filters button that calls `onClearFilters`. Error replaces the table body with an inline panel in the same layout and a Retry button that calls the query's `refetch`.

*Forms*
- **AC-17**: Every form field component takes `field={formik.getFieldProps(name)}` and `meta={formik.getFieldMeta(name)}` (checkboxes use `getFieldProps({ name, type: "checkbox" })`). Fields whose value is not a text event (select, combobox, radio group, radio card, OTP, date range, switch) also take `helpers={formik.getFieldHelpers(name)}`; they call `helpers.setValue` on change and `helpers.setTouched(true)` when their popup closes or the control loses focus. No field needs a `FormikProvider`, and the kit does not use Base UI's `Field` or `Form` components.
- **AC-18**: Each field renders a visible label, an optional hint, and an error message in normal flow below the input. Ids come from `useId`, not from the field name. The control has `aria-invalid` when in error and `aria-describedby` pointing at the hint and the error. An error shows once the field is touched or after a submit attempt. Required fields show a marker and set `aria-required`.
- **AC-19**: The kit provides `TextField` (with prefix and suffix addons and a show/hide toggle for passwords), `TextareaField` (with an optional live counter), `SelectField`, `ComboboxField`, `CheckboxField`, `RadioGroupField`, `RadioCardField` (the bordered card from Session Details, a styled variant of the radio group), `OtpField`, `DateRangeField` (built on the existing calendar) and `SwitchField`, with the option, async and value shapes in the component contracts table.
- **AC-20**: `OtpField` takes 6 digits by default (a `length` prop can change it). It accepts digits only, fills every slot from one paste, supports `autocomplete="one-time-code"` and the numeric keypad, shows the focus ring on the active slot, is announced as one labelled input, and calls an optional `onComplete` when the last digit is entered.
- **AC-21**: The submit button is disabled only while the submit is running, and then it shows its loading state. Pressing Enter while a submit is running does nothing. Submitting with errors marks every field touched, shows every error, moves focus to the first invalid control in page order (found by `[aria-invalid="true"]`), and announces "N fields need attention" politely. The same focus rule runs after server field errors (HTTP 422) are set. Edit forms that have no changes use `ariaDisabled` with `DisabledReason` "No changes yet", which keeps the Figma's grey look while staying focusable.
- **AC-22**: Forms follow the controller pattern: `features/<area>/hooks/use<Name>Controller.ts` owns `useFormik`, the Yup schema and `onSubmit`, calls a React Query mutation from `features/<area>/api/`, shows the success or error toast, maps server field errors with `formik.setErrors`, and returns `{ formik, isLoading }`. The component only renders fields and the submit button. `docs/design.md` shows the pattern with one example.

*Dialogs and blocked actions*
- **AC-23**: `ConfirmDialog` is built on Base UI `AlertDialog` and matches the Figma modal (tone icon, title, body, Cancel plus action). Focus starts on Cancel, Tab stays inside, Escape and the close button cancel, and on close focus returns to the trigger, or to a `returnFocusTo` fallback (the table or page heading) when the trigger no longer exists. While the action runs, the action button shows loading, Cancel and the close button are disabled, and Escape and outside clicks are ignored.
- **AC-24**: Dialog actions follow one contract: `onConfirm` returns a promise. If it resolves, the dialog closes itself. If it rejects, the dialog returns to idle and stays open. The caller shows the error toast and then rethrows, so a swallowed error never looks like success.
- **AC-25**: `TypeToConfirmDialog` (on `AlertDialog`) adds a text input that gets focus first. The phrase is shown in the body in a code style. The action stays disabled until the typed value matches the phrase, compared after trimming outer spaces, collapsing inner spaces, and ignoring letter case. Paste is allowed. Enter submits once the value matches. The input has `autoComplete="off"` and `spellCheck={false}`.
- **AC-26**: `ReasonDialog` (on `Dialog`) holds a textarea that gets focus first, with a counter ("12 / 500"). Length counts characters of the trimmed text (`Array.from(text.trim()).length`). `min` and `max` are required props (`min` may be 0). Input beyond `max` is blocked, including paste, which is cut to `max`. Under `min`, the submit is disabled and the hint reads "At least N characters", announced politely once when it appears and once when it clears; the counter itself is not announced. The trimmed reason is passed to `onConfirm`.
- **AC-27**: `BlockingDialog` (on `AlertDialog`) shows why an action cannot happen and, optionally, a next step link that closes the dialog and goes to an internal route. It has one close button labelled "Close", which gets focus first, and no destructive button.
- **AC-28**: `DisabledReason` puts the control into its `ariaDisabled` mode (no wrapper element, no extra tab stop), renders the reason in an always present visually hidden element linked by `aria-describedby`, and shows a tooltip with the reason on hover and on keyboard focus. The tooltip stays open while hovered, and Escape closes it. It is never used for permission based hiding.

*Page parts, layout and accessibility*
- **AC-29**: The kit provides the page level parts in the Figma, with the contracts in the component table: `PageHeader` (renders the page's only `h1`), `Breadcrumb` (`nav` labelled "Breadcrumb", last item `aria-current="page"`), `MetricCard` (with its own loading skeleton), `SectionCard` (titles are `h2`), `DetailGrid` (label and value pairs in up to three columns; an empty value shows "Not provided" in muted text) and `AuthLayout` with two variants, `split` (hero image left with a dark overlay under the headline, form right, Tenant portal; the hero hides below 1024px) and `card` (centred card, Platform portal).
- **AC-30**: Every interactive element in the kit is reachable by Tab in visual order and shows a visible focus outline on `:focus-visible` (2px `--ring`, offset 2px; inset inside clipped containers such as the table wrapper). Every existing `ring-*/50` and `ring-3` focus style in the primitives is replaced.
- **AC-31**: The portal is desktop first with a minimum supported width of 1024px. Below that width tables scroll sideways inside a focusable region (`role="region"`, labelled with the table's name, `tabIndex={0}`), and dialogs fit the viewport. Skeleton pulse, spinners and toast motion stop under `prefers-reduced-motion`. Long names in table cells and dialog titles wrap and never overflow.
- **AC-32**: `eslint-plugin-jsx-a11y`'s recommended rules are on in `eslint.config.mjs` (spread from `jsxA11y.flatConfigs.recommended` without declaring the plugin a second time), the kit's field and label components are registered in its settings, and `yarn lint` passes with no a11y errors.

## Decision

**Chosen option**: Option 1: Restyle the existing shadcn and Base UI kit through two layer tokens, and build the admin patterns on top.

Keep the shadcn components on Base UI, map the Figma variables into a raw palette plus shadcn's semantic variables, add the admin patterns as composed components, guard contrast with a token check script, and document everything in `docs/design.md`.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Design source**: Figma file `HlaydYbHqVVzmZTPkusjmm` (CareConnect, Admin Back Office). Frames used:

| Section | Node | Shows |
|---|---|---|
| Auth, Tenant portal | `4052:16943` | split hero sign in, account setup, email code, recovery |
| Auth, Platform portal | `4052:17259` | centred card versions of the same |
| Roles, Tenant portal | `4057:25963` | metric cards, card grid, permission matrix, confirm and blocking dialogs |
| Roles, Platform portal | `4057:30463` | same patterns with the Admin sidebar |
| Sessions | `4064:39350` and `4064:40811` | table, badges, pagination, empty state, detail grid, radio cards, toast |
| Components page | `4022:18467` | sidebar and nav parts (Tenant and Admin types), used by feature 6 |

Use the Figma MCP (`get_design_context`, `get_screenshot`) on these nodes while building. When a frame and the tables below disagree, the tables win.

**Data model sketch**: this feature stores no data. Its "model" is the token set and the component contracts below.

*Raw palette* (layer 1, in `@theme`, referenced only by `globals.css`):

| Scale | Steps | Values |
|---|---|---|
| `brand` | 50, 500, 600, 700 | `#FEF5F2`, `#EB5E20`, `#CC400C`, `#B2370A` |
| `teal` | 50, 200, 500, 700, 800 | `#EFFBFC`, `#97DDE3`, `#20BEC9`, `#10767F`, `#185E64` |
| `grey` | 50, 100, 200, 300, 400, 500, 600, 700, 800, 900 | `#FAFAFA`, `#F0F2F5`, `#E9EAEB`, `#D0D5DD`, `#98A2B3`, `#667185`, `#757575`, `#344054`, `#2C2C2C`, `#101928` |
| `success` | 50, 200, 500, 700 | `#ECFDF3`, `#ABEFC6`, `#079455`, `#067647` |
| `warning` | 50, 200, 300, 700 | `#FFFAEB`, `#FEDF89`, `#FEC84B`, `#B54708` |
| `danger` | 50, 200, 500, 700, 800 | `#FBEBEA`, `#F4C7C3`, `#D64545`, `#B42318`, `#912018` |
| `ink` | 900 | `#0D0D0D` |
| `overlay` | | `#0A0D12` (dialogs at 70% with a 16px backdrop blur; auth hero at 60%, no blur) |

Brand 700, the 50 step of teal, the 700 and 800 steps of success, warning and danger, and grey 200 are not Figma variables. They are the nearest steps of the same Untitled UI style ramp, added for contrast. `docs/design.md` marks them "added for contrast".

*Semantic layer* (layer 2, in `:root`, registered as `--color-*` in `@theme inline`):

| Token | Value | Use |
|---|---|---|
| `--background`, `--card`, `--popover` | white | page and surfaces |
| `--foreground` | `ink-900` | primary text |
| `--muted-foreground` | `grey-500` | supporting text on white and `grey-50` only |
| `--subtle-foreground` (new) | `grey-700` | supporting text on `grey-100` |
| `--placeholder` (new) | `grey-600` | input placeholders, on white only |
| `--muted`, `--accent` | `grey-50` | row hover, subtle fills |
| `--border` | `grey-200` | card and table borders, dividers (decorative) |
| `--input` | `grey-500` | input, checkbox and radio borders (meaningful, 3:1) |
| `--primary` | `brand-600` | filled primary buttons, links, checked controls, selected radio card border |
| `--primary-hover` (new) | `brand-700` | primary button hover |
| `--primary-foreground` | white | text on primary |
| `--brand-accent` (new) | `brand-500` | active nav bar, decorative only |
| `--brand-tint` (new) | `brand-50` | selected radio card fill, active nav fill |
| `--destructive` | `danger-700` | destructive buttons only |
| `--destructive-hover` (new) | `danger-800` | destructive button hover |
| `--ring` | `brand-600` | focus outline |
| `--skeleton` (new) | `grey-100` | skeleton blocks |
| `--success`, `--warning`, `--danger`, `--info`, `--neutral` | 700 step (`success-700`, `warning-700`, `danger-700`, `teal-700`, `grey-700`) | status text and tone icons; `--danger` is also inline error text |
| `--<tone>-tint` | 50 step (`success-50`, `warning-50`, `danger-50`, `teal-50`, `grey-100`) | badge, toast and alert fills |
| `--<tone>-border` | 200 step (`success-200`, `warning-200`, `danger-200`, `teal-200`, `grey-300`) | badge, toast and alert borders (decorative) |

Rule: `--destructive` is for destructive buttons, `--danger` for everything else red. Both are `danger-700`.

*Allowed pairs* (what `design/contrast-pairs.json` holds; the check script fails below the minimum):

| Foreground | Background | Minimum | Expected |
|---|---|---|---|
| `foreground` | white, `grey-50`, `brand-50` | 4.5 | above 17 |
| `muted-foreground` | white, `grey-50` | 4.5 | 4.92, 4.72 |
| `subtle-foreground` | `grey-100` | 4.5 | about 9.3 |
| `placeholder` | white | 4.5 | 4.61 |
| `primary` (link text) | white | 4.5 | 4.88 |
| white | `primary`, `primary-hover`, `destructive`, `destructive-hover` | 4.5 | 4.88, 6.1, 6.57, above 8 |
| each tone text | its tint | 4.5 | success 5.40, warning 5.20, danger 5.69, info 5.07, neutral 9.33 |
| `danger` (error text) | white | 4.5 | 6.57 |
| `input` (border) | white, `grey-50` | 3 | 4.92, 4.72 |
| `primary` (selected card border, checked control) | white, `brand-50` | 3 | 4.88, 4.54 |
| `ring` | white, `grey-50`, `brand-50`, `grey-200` | 3 | 4.88, 4.67, 4.54, 4.05 |
| each tone icon (700 step) | white and its tint | 3 | all above 5 |
| white | `overlay` at 60% over the hero photo | 4.5 | the script checks white on `#0A0D12` at 60% over pure white, the worst case (5.11) |

*Component state table*:

| Part | Default | Hover | Active | Disabled (also `ariaDisabled`) |
|---|---|---|---|---|
| Button primary | bg `primary`, text white | bg `primary-hover` | bg `primary-hover`, 1px down | bg `grey-300`, text white (disabled text is exempt from contrast rules) |
| Button secondary | bg white, border `input`, text `foreground` | bg `grey-50` | bg `grey-100` | bg white, border `border`, text `grey-400` |
| Button ghost | transparent, text `foreground` | bg `grey-50` | bg `grey-100` | text `grey-400` |
| Button destructive | bg `destructive`, text white | bg `destructive-hover` | bg `destructive-hover` | as primary disabled |
| Button destructive outline | bg white, border `danger`, text `danger` | bg `danger-tint` | bg `danger-tint` | border `border`, text `grey-400` |
| Button link | text `primary`, underline on hover; inside running text always underlined | underline | underline | text `grey-400`, no underline |
| Input | bg white, border `input` | border `grey-700` | focus: border `primary` plus outline | bg `grey-50`, border `border`, text `grey-500` |
| Input in error | border `danger` | same | same | n/a |
| Table header | bg `grey-50`, text `muted-foreground`, 12/18 medium | | | |
| Table row | bg white | bg `muted` | | |
| Table row selected | bg `brand-tint` | bg `brand-tint` | | |

Every Button and Input default, hover and disabled pair that carries text is in the allowed pairs file, apart from disabled text.

*Type scale* (DM Sans): caption, table header and badge 12/18 (500 or 600); body, input, table cell and button 14/20 (400 body, 500 label and button); body large and card title 16/24 (500 or 600); section title 18/28 (600); page title 24/32 (600); metric number 32/40 (700); auth hero headline 40/48 (600). Figma's 100% line height is not used, because it clips descenders.

*Spacing, radius, shadow, layering*: Tailwind's default 4px spacing scale covers every Figma spacing token. Page padding is 32px. Radius is explicit: `sm` 6px, `md` 8px (buttons, inputs), `lg` 10px, `xl` 12px (cards, table wrapper), `2xl` 16px (dialogs), `full`. Shadows (colour `#0A0D12`): `xs` 0 1px 2px at 5% (buttons, inputs); `sm` 0 1px 3px at 10% plus 0 1px 2px with a 1px negative spread at 10% (cards); `xl` 0 20px 24px with a 4px negative spread at 8%, plus 0 8px 8px with a 4px negative spread at 3%, plus 0 3px 3px with a 1.5px negative spread at 4% (dialogs, popovers). The Figma's inner "skeuomorphic" button shadow is not used. Layering, lowest first: page, sticky table header (10), popover and tooltip (40), dialog overlay and dialog (50), toast viewport (60). Dialog widths are 400px (confirm, blocking) and 480px (type to confirm, reason); popovers are at most 360px wide.

*Format rules*: dates show as `30 Nov 2026` and times as `14:05` (24 hour), formatted with `date-fns` in the `Africa/Lagos` time zone with locale `en-GB`. Relative times ("2 mins ago") are used only for activity under 24 hours. Numbers use thousands separators (`12,480`); metric cards never abbreviate to K or M. Money shows as `₦12,480.00`. Dates in URLs and APIs are ISO `YYYY-MM-DD`. These are defaults; if feature 2 (domain types) settles a different locale or currency rule, it updates `docs/design.md`.

*Component contracts*:

| Component | Key props |
|---|---|
| `DataTable<T>` | `columns`, `data: T[]`, `getRowId(row): string`, `getRowHref(row): string`, `label` (accessible name), `page`, `totalPages`, `pageSize?` (default 10), `status: "pending" \| "fetching" \| "success" \| "error"`, `onRetry`, `empty: { icon, title, text, action? }`, `hasActiveFilters`, `onClearFilters`, `selectable?`, `bulkActions?(selectedRows: T[])`, `defaultSort?` |
| `useTableParams(config)` | `config`: `{ prefix?, tabs?: readonly string[], defaultTab?, sortableFields: readonly string[] (taken from the columns), defaultSort?, filters: Record<string, parser> }`; filter parsers are limited to `parseAsStringLiteral`, `parseAsArrayOf(parseAsStringLiteral)`, an id parser, and `parseAsIsoDate`; returns `{ page, sort, tab, filters, setPage, setSort, setTab, setFilters, resetFilters, clampPage(totalPages), activeFilterCount }` |
| Field components | `field`, `meta`, `helpers?`, `label`, `hint?`, `required?`, plus: `prefix?`, `suffix?` (TextField); `maxLength?`, `showCounter?` (TextareaField); `options: { value: string, label: string, disabled?: boolean }[]` (Select, RadioGroup, RadioCard; RadioCard options also take `description?` and `badge?`); `options?` or `loadOptions(query: string, signal: AbortSignal): Promise<Option[]>` with a 300ms debounce, a 2 character minimum, and the selected option's label kept when options change (Combobox); `length?`, `onComplete?` (Otp); value `{ from: string, to: string }` as ISO dates, with `from` not after `to`, plus `minDate?`, `maxDate?` (DateRange) |
| `Form` | `formik`, `children`, `aria-label?`; renders `<form noValidate>`, guards against a second submit while one runs, runs the focus first invalid rule after a failed submit and after server errors |
| `SubmitButton` | `formik`, `loading`, `children` |
| `ConfirmDialog` | `open`, `onOpenChange`, `tone: "danger" \| "warning" \| "info"`, `title`, `description`, `confirmLabel`, `onConfirm(): Promise<void>`, `returnFocusTo?` |
| `TypeToConfirmDialog` | as `ConfirmDialog`, plus `phrase` |
| `ReasonDialog` | as `ConfirmDialog`, plus `min`, `max`, `reasonLabel`; `onConfirm(reason: string): Promise<void>` |
| `BlockingDialog` | `open`, `onOpenChange`, `title`, `description`, `nextStep?: { label, href }`, `returnFocusTo?` |
| `DisabledReason` | `reason`, `children` (one `Button` or control that accepts `ariaDisabled`) |
| `Badge` | `tone`, `children` (label text), `dot?`, `size?` |
| `PageHeader` | `title`, `description?`, `breadcrumb?: { label, href? }[]`, `actions?` |
| `MetricCard` | `label`, `value: number`, `loading?`, `format?: "number" \| "money"` |
| `SectionCard` | `title`, `description?`, `actions?`, `children` |
| `DetailGrid` | `items: { label, value?: ReactNode }[]`, `columns?: 1 \| 2 \| 3` (default 3) |
| `AuthLayout` | `variant: "split" \| "card"`, `children` |
| `notify` | `notify.success(title, body?)`, and the same for `error`, `warning`, `info` |

*File layout*:
- `components/ui/`: primitives (button, input, badge, checkbox, radio, select, combobox, textarea, tooltip, otp, alert dialog, plus the existing ones).
- `components/form/`: `Form`, `SubmitButton` and the `*Field` components wired to Formik.
- `components/patterns/`: `data-table/` (table, pagination, bulk bar, `useTableParams`), `dialogs/`, `states/` (empty, no results, error, skeletons), `page/` (page header, breadcrumb, metric card, section card, detail grid), `auth-layout.tsx`, `disabled-reason.tsx`.
- `lib/notify.ts` (client module), `lib/format.ts` (date, number and money formatting).
- `design/contrast-pairs.json` and `scripts/check-contrast.mjs`.
- `public/brand/`: logo SVG and the auth hero image, exported from Figma.
- `app/layout.tsx` mounts, in order: `NuqsAdapter`, the toast provider and viewport, the tooltip provider. Pages that read search params through `useTableParams` render the table inside a `Suspense` boundary with the skeleton as fallback.

**State transitions**: none stored. Three UI state rules matter:
- Table view: `page` resets to 1 in the same URL update as any change to `tab`, `sort` or `filters`; selection clears on any change to `page`, `tab`, `sort`, `filters` or the returned rows.
- Table data: `pending` (skeletons) → `success` or `error`; from `success`, a param change gives `fetching` (previous rows plus progress bar) → `success` or `error`.
- Confirm dialogs: `idle` → `pending` (on confirm; buttons locked; Escape, outside click and close ignored) → closed when `onConfirm` resolves, or back to `idle` when it rejects.

**API surface**: no HTTP endpoints. The kit's surface is the component contracts above. The cross feature contract is with feature 3 (API client and mock layer): list queries take `page`, `pageSize`, `sort` and the filter values, and return rows plus `totalPages`; errors come back with a normalised message for toasts and, for HTTP 422, a field error map that controllers pass to `formik.setErrors`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Show "Page X of Y" | X, Y | X: `page` URL param (default 1, clamped); Y: `totalPages` from the list response, mapped by feature 3, shown as 1 when it is 0 |
| Fetch a page | page size | `pageSize` prop (default 10), sent in the query |
| Disable Next | is last page | derived: `page >= totalPages` |
| Show Filters count | active filter count | derived in `useTableParams`: filters whose value differs from the default, each counted once |
| Choose empty or no results | which variant | derived: `hasActiveFilters` (filter count above 0 or tab not the default) |
| Bulk bar "N selected" | N | TanStack row selection state for the visible page, keyed by `getRowId` |
| Sort a column | field and direction | `sort` URL param `field.asc` or `field.desc`, split on the last dot; field must be in `sortableFields` (from columns with `enableSorting`), else the default sort applies |
| "Showing N results" | N | rows returned for the current page |
| Reason dialog limits | `min`, `max` | required props; callers pass the FRD limits from feature 2's shared limits module, or until it exists, the FRD value as a named constant in the feature |
| Type to confirm | phrase | `phrase` prop from the calling feature |
| Disabled tooltip | reason text | `reason` prop from the calling feature |
| Badge colour | tone | each feature's own status to tone map, following the tone meanings |
| Toast text | title, body | the controller hook: success copy from the feature, error copy from feature 3's normalised error message |
| Field error | message | Yup schema in the controller; server field errors from feature 3's 422 map |
| "N fields need attention" | N | count of keys in `formik.errors` after a failed submit |
| Dates, numbers, money | formatted text | `lib/format.ts` using the format rules above |
| Auth layout variant | `split` or `card` | the route group: Tenant auth routes use `split`, Platform auth routes use `card` (wired by features 5 and 6) |
| Hero image, logo | image files | exported from Figma frame `4052:16943` (hero) and the logo instance, saved in `public/brand/`; the hero image is decorative (`alt=""`) |

**Key invariants**:
- No colour literal and no raw scale class outside `app/globals.css`. Components and features use semantic token classes only.
- The 500 steps of brand, teal, warning and danger are decoration only. Text, meaningful icons and meaningful borders use the steps in the allowed pairs table.
- Every new colour pair a component introduces is added to `design/contrast-pairs.json` in the same change.
- One font family. One icon library (`lucide-react`), with one named exception: the app shell nav uses the Figma sidebar icon set (spec 0004, AC-8a).
- Permission based controls are hidden (feature 4), never disabled. `DisabledReason` is only for state based blocks ("role in use", "already disbursed", "no changes yet").
- Tone meanings never change between screens: success = active, approved, paid, healthy; warning = pending, expiring, at risk, needs attention; danger = rejected, failed, locked, suspended, Red Zone; info = in review, scheduled, in progress; neutral = inactive, draft, default, archived. When a status fits two tones, the more severe one wins (danger over warning over info).
- Badges and toasts always carry text; colour is never the only signal.
- URL params hold only ids, enum values, page, sort, and dates about records (created, updated, due), never dates about people (such as date of birth). Never names, emails, phone numbers, NIN, BVN or other personal data, because URLs end up in browser history, logs and shared links. Filter parsers are limited to the list in the `useTableParams` contract; a free text filter, if ever needed, stays in component state.
- Blocked action rule: one short line explains it → `DisabledReason`. It needs a paragraph or a next step → `BlockingDialog`. Follow the Figma where it already decides (for example "Role cannot be deleted" is a `BlockingDialog`).
- A dialog action's `onConfirm` either resolves (success) or rejects (failure); callers toast and rethrow, never swallow.

**Security model**: the kit holds no data and makes no calls. It must not weaken the rules other features enforce: it never renders a permission locked control as disabled (feature 4 hides it); it keeps personal data out of URLs (invariant above); toasts show the normalised message from feature 3, never a raw server error body or stack. The product handles health and identity data, so these rules matter even in UI code.

**Configuration required**: no environment variables or credentials. One new dependency: `nuqs` (confirm its App Router adapter supports Next 16 when installing, and read the bundled Next 16 docs on `useSearchParams` and Suspense first, as `AGENTS.md` asks). The OTP field uses Base UI's own `OTPField`, so nothing else is added. `eslint-plugin-jsx-a11y` is already installed through `eslint-config-next`; only its recommended rule set is newly turned on. `yarn lint` runs `eslint && node scripts/check-contrast.mjs`.

**Critical test scenarios**:
- Happy path: a list screen loads with skeletons, shows rows and "Showing 10 results", the admin switches the tab to Active (one fetch), sorts by Last activity, pages forward (previous rows stay while loading), opens a row with cmd click and then with Enter, comes back, and sees the same tab, sort and page, verifies **AC-10**, **AC-11**, **AC-14**, **AC-15**, **AC-16**
- Happy path: on the sign in form, browser autofill fills both fields and Sign in is clickable; submitting with an invalid email shows the error, focuses that field and announces "1 field needs attention"; a valid submit shows the button's loading state and Enter does nothing until it ends, verifies **AC-17**, **AC-18**, **AC-21**, **AC-22**
- Failure case: the list query fails; the error panel replaces the rows; Retry refetches and the rows appear, verifies **AC-16**
- Failure case: a confirm action rejects; the caller's error toast stays until closed; the dialog returns to idle and stays open; Escape was ignored while pending, verifies **AC-9**, **AC-23**, **AC-24**
- Edge: a URL with `page=abc&sort=password.asc` renders page 1 in the default sort; `page=999` on a 3 page list is clamped to 3 and the URL is replaced, verifies **AC-14**
- Edge: after a bulk action removes rows, the selection is empty and the bar disappears, verifies **AC-12**
- Edge: the reason dialog stays disabled at `min - 1` characters (spaces do not count), enables at `min`, and a long paste is cut to `max`, verifies **AC-26**
- Edge: pasting `123456` into the OTP field fills all six slots and calls `onComplete`, verifies **AC-20**
- Keyboard: Tab through a list screen, the Filters popover (Escape inside an open select closes only the select), a dialog, a `DisabledReason` button (the reason is read and the tooltip shows) and a form; every stop shows the focus outline, focus never leaves an open dialog, and it returns to the trigger or the fallback on close, verifies **AC-15**, **AC-23**, **AC-28**, **AC-30**
- Contrast: `yarn lint` fails when a pair in `design/contrast-pairs.json` is changed to `#D0D5DD` on white, and passes on the real tokens, verifies **AC-2**, **AC-6**, **AC-7**
- Permission: a control the admin cannot use is absent (feature 4), and no `DisabledReason` in the codebase is fed a permission check, verifies **AC-28**

## Build plan

Ordered as Tracer Bullet slices (the scope's approach): each slice delivers just enough kit for the next real screen in the build order, so the kit is proven by real use instead of a showcase. `docs/design.md` grows with each slice.

*Slice 1: theme foundation (unblocks everything)*
1. Rewrite `globals.css`: raw palette, semantic layer, `--color-*` registrations, default palette reset, explicit radius, shadows, layering, type scale, `color-scheme: light`; remove the dark theme, satisfies **AC-1**, **AC-2**, **AC-4**
2. Load DM Sans as `--font-dm-sans` and map `--font-sans` to it; remove Geist and Geist Mono, satisfies **AC-3**
3. Add `design/contrast-pairs.json` and `scripts/check-contrast.mjs`, wire both into `yarn lint`, satisfies **AC-2**, **AC-6**
4. Turn on the jsx-a11y recommended rules and fix what they report, satisfies **AC-32**
5. Restyle the existing primitives (button, input, dialog, popover, tabs, switch, calendar, skeleton, spinner, toast) to the tokens and the state table; add the button variants, sizes, `loading` and `ariaDisabled`; replace focus rings with the outline; strip `dark:` classes; add reduced motion; build `lib/notify.ts` and the top right toast viewport, satisfies **AC-4**, **AC-8**, **AC-9**, **AC-30**, **AC-31**
6. Add `lib/format.ts` and write the first version of `docs/design.md` (tokens, pairs, type, spacing, radius, shadows, layering, state table, tone meanings, format rules), satisfies **AC-5**

*Slice 2: forms and auth (unblocks feature 5, sign in)*
7. Build `Form`, `SubmitButton`, `TextField` (addons, password toggle), `CheckboxField` and `OtpField` on Base UI `OTPField`, satisfies **AC-17**, **AC-18**, **AC-20**, **AC-21**
8. Add `Tooltip` and `DisabledReason` (edit forms need "No changes yet"), satisfies **AC-28**
9. Export the logo and hero image from Figma into `public/brand/`; build `AuthLayout` with `split` and `card`, satisfies **AC-29**
10. Add the controller pattern section to `docs/design.md`, with the sign in form as the worked example, satisfies **AC-22**, **AC-5**

*Slice 3: list screens (unblocks feature 7, KYC queue)*
11. Add `nuqs` and `NuqsAdapter`; build `useTableParams` with prefixes, allowed parsers, batching, defaults and page clamping, satisfies **AC-14**
12. Add `SelectField`, `ComboboxField` and `DateRangeField` (the filters need them), satisfies **AC-19**
13. Build `DataTable` with two line cells, the stretched row link, opt in sort, opt in selection with the bulk bar, the scroll region, and `Pagination`, satisfies **AC-10**, **AC-11**, **AC-12**, **AC-13**, **AC-31**
14. Build `SegmentTabs`, the `Filters` popover (Formik seeded from the URL, Apply, Reset, count), and the loading, fetching, empty, no results and error states, satisfies **AC-15**, **AC-16**
15. Build `Badge`, `PageHeader`, `Breadcrumb`, `MetricCard`, `SectionCard` and `DetailGrid`, satisfies **AC-7**, **AC-29**

*Slice 4: decisions and settings (unblocks feature 8, KYC decision, and the Roles and Sessions screens)*
16. Build `ConfirmDialog`, `TypeToConfirmDialog` and `BlockingDialog` on `AlertDialog`, and `ReasonDialog` on `Dialog`, with the shared pending and focus return behaviour, satisfies **AC-23**, **AC-24**, **AC-25**, **AC-26**, **AC-27**
17. Add `TextareaField`, `RadioGroupField`, `RadioCardField` and `SwitchField`, satisfies **AC-19**
18. Finish `docs/design.md`: table rules, dialog contract, blocked action rules, hidden versus disabled, the URL privacy rule, satisfies **AC-5**

## Consequences

**Positive**:
- Features 5 to 33 build screens from finished parts, which matters with one developer and nine weeks.
- AA is built into the tokens once and guarded on every lint run, instead of being checked screen by screen.
- Keeping shadcn's variable names means future `shadcn add` components pick up the brand with little rework.
- URL table state gives refresh safe, shareable queues, and the React Query key comes straight from it.
- Submit is never stuck grey, so browser autofill and screen reader users can always submit and learn what is wrong.

**Negative / tradeoffs**:
- Buttons, links, input borders, error text and success badges are darker than the Figma. The designer should know, or the next Figma round will drift back.
- The contrast script checks token pairs, not rendered pages. Focus order, screen reader output and contrast over images are still only checked by hand and on the first real screens.
- Resetting Tailwind's default palette means any copied snippet using `bg-gray-100` style classes breaks until it is changed to tokens.
- `lucide-react` glyphs differ slightly from the Figma's icon set. (The app shell nav is the exception and uses the Figma set; see spec 0004 AC-8a.)
- Selection is per page only: an admin cannot select 40 rows across four pages for one bulk action.
- `history: "replace"` means Back leaves the list instead of stepping through page changes.
- Light only: adding dark mode later means a second semantic layer and a fresh contrast pass.
- The kit does not use Base UI's `Field` and `Form`, so it hand wires labels, descriptions and errors itself.

**Neutral**:
- The kit serves both portals; only `AuthLayout`'s variant and feature 6's nav config differ between them.
- The sidebar, top bar and nav configs belong to feature 6, built from the Figma Components page.
- `docs/design.md` and `design/contrast-pairs.json` become files every UI change keeps current.

## Follow-up

- [ ] The Figma has two portals (Tenant and Platform admin) and this app serves both, but the scope describes one back office. Run `/scope` to add the Platform portal screens (Tenant Management, Subscriptions & Billing, Platform Monitoring, Support & Escalation) or record where they live.
- [ ] Feature 5's scope row says TOTP, but the Figma sign in shows a code sent by email ("Check your email"). Settle this in `/architect admin sign in with TOTP`.
- [ ] Tell the designer about the contrast changes: `#CC400C` for brand text, buttons and selected borders; `#B42318` for error text and destructive buttons; `#067647` for success text; `#667185` for input borders; `#757575` for placeholders; 700 steps for tone icons.
- [ ] `/sync`: add a pointer to `docs/design.md` in `AGENTS.md`, record `nuqs` in the stack line, note the `components/form/`, `components/patterns/` and `design/` folders and the contrast check in `yarn lint`, and fill the `Build approach` line (Tracer Bullet).
- [ ] Feature 3 (API client and mock layer) must accept `page`, `pageSize`, `sort` and filters on list queries and return `totalPages`, a normalised error message, and a field error map for HTTP 422.
- [ ] Feature 2 (domain types) should export the FRD text limits (reason min and max) and confirm or replace the format rules (locale, time zone, currency).
- [ ] Add automated axe checks once `/test` sets up Playwright; until then, run a manual keyboard and screen reader pass on each new screen.
- [ ] Agent Skills for `nuqs` and `eslint-plugin-jsx-a11y` were deferred ("not now"). Add them later if the build keeps guessing at their conventions.
- [ ] Unsaved changes guard (leaving a half filled form or a typed reason) is not in this kit. Decide it when the first long form is built.
- [ ] If an admin later needs to select rows across pages for a bulk action (payroll, KYC), revisit the per page selection rule.
