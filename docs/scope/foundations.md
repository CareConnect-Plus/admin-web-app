# Foundations

The ground every screen stands on, plus two shared patterns (live updates and
exports) that are placed in the build order right before the first screen that
needs them. Back to [index](index.md).

## Foundation

### A. Stack & scaffold · existing

Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4, shadcn/ui on
Base UI, Redux Toolkit, React Query, Formik with Yup, Axios. Providers are wired
in the root layout. code in `app/`, `providers/`, `redux/`

### B. Coding standards & tooling · existing

Root `AGENTS.md` conventions, ESLint, and Prettier with Tailwind class sorting.
The `Build approach` line in `AGENTS.md` still reads TBD; `/sync` can record
Tracer Bullet there. code in `AGENTS.md`, `eslint.config.mjs`,
`prettier.config.js`

### 1. Design system & UI foundation · in-progress

One visual language and a kit of admin patterns, so about 30 screens look and
behave the same and meet WCAG 2.2 AA. Ten primitives already exist (button,
input, dialog, tabs, popover, switch, calendar, toast, spinner, skeleton), but
the theme is still the neutral default and the admin patterns are missing.
**Done when:** `design.md` records brand tokens, type, spacing, and status
colors (red, amber, green used the same way everywhere); the kit covers a data
table (sort, filter, pagination, row click), form fields with inline errors,
select, badge, a reason dialog with a character counter and min/max limits,
confirm and double confirm dialogs, disabled with tooltip, and empty, loading,
and error states; every component works by keyboard with visible focus and AA
contrast.

- [x] Design it (spec): `/architect design system & UI foundation`
- [x] Build it: `/develop design system & UI foundation`
    - [x] Theme foundation: tokens, DM Sans, light only, contrast script, a11y
          lint, restyled primitives, toasts, first `docs/design.md` (AC-1 to
          AC-6, AC-8, AC-9, AC-30 to AC-32)
    - [x] Forms and auth: Formik fields, OTP, `DisabledReason`, `AuthLayout`,
          controller pattern (AC-17, AC-18, AC-20 to AC-22, AC-28, AC-29)
    - [x] List screens: URL state, `DataTable`, pagination, tabs, filters,
          states, badge, page parts (AC-7, AC-10 to AC-16, AC-19, AC-29)
    - [x] Decisions and settings: confirm, type to confirm, reason and blocking
          dialogs, remaining fields, finished `docs/design.md` (AC-5, AC-19,
          AC-23 to AC-27)
- [ ] Verify it: `/check verify design system & UI foundation`
- [x] Test it: `/test design system & UI foundation` spec
      [0001](../specs/0001-design-system-ui-foundation/index.md) · code in
      `components/ui/`, `components/form/`, `components/patterns/`,
      `app/globals.css`

### 2. Domain types & API contracts · done

The frontend's data model: typed entities and enums lifted from the FRD (admin
roles, account, KYC, intake, incident, payroll, and ticket statuses, and so on),
so every feature and every mock speaks the same shape while the backend is still
being built. **Done when:** each FRD entity and enum has one shared type; the
FRD's field limits (reason lengths, numeric ranges, money precision) live in one
place that every form reuses; the contract is agreed with the backend team, or
clearly marked as assumed.

- [x] Design it (spec): `/architect domain types & API contracts`
- [x] Build it: `/develop domain types & API contracts`
    - [x] Thin thread: snapshot and generator, `Domain` and `Input`, `Me` to
          `AdminUser`, platform modules, a Platform Owner reaching `/tenants`
          (AC-1 to AC-3, AC-9 to AC-11)
    - [x] Permission model: tenant modules, full route map, stub fixtures,
          old catalog removed, tests moved to `stubAdminUser` (AC-8, AC-10,
          AC-12, AC-13, AC-15)
    - [x] Domain types by area: status unions, `humanizeEnum`, auth, roles,
          admins, sessions, tenants (AC-4 to AC-7)
    - [x] Field limits checked against the snapshot, full green run (AC-14,
          AC-15)
- [x] Verify it: `/check verify domain types & API contracts`
- [x] Test it: `/test domain types & API contracts` spec
      [0005](../specs/0005-domain-types-api-contracts/index.md) · code in
      `lib/api/`, `lib/limits.ts`, `features/permissions/`, `features/auth/`,
      `features/{roles,admins,sessions,tenants}/types.ts`

### 3. API client & mock layer · done

One way to call the backend, and a mock layer that answers the same calls, so
each feature can be built and demoed now and switched to the real endpoint the
day it lands. **Done when:** one HTTP client handles base URL, credentials, and
error shapes; a 401 sends you to sign in and a 403 shows an access denied state;
query key and cache conventions are recorded; each feature's endpoints can be
flipped between mock and real by configuration, with no change to screen code.

- [x] Design it (spec): `/architect API client & mock layer`
- [x] Build it: `/develop API client & mock layer`
    - [x] Thin thread: config, `apiClient`, errors, session, `authApi`,
          MSW auth handlers, `ApiProvider`, controllers on `authApi`, Vitest
          server; sign in lands on `/tenants` through the mock (AC-1 to AC-4,
          AC-13, AC-15, AC-17, AC-19, AC-20, AC-22)
    - [x] Session lifecycle: shared refresh, session end, reload restore,
          sign out with logout (AC-5 to AC-8, AC-21)
    - [x] Errors and conventions: query defaults, mutation toasts,
          `QueryErrorState`, `adminPath`, `roles` group and mock store
          (AC-10 to AC-14, AC-18)
    - [x] Real switch: trusted devices, config validation, latency, sign in
          against the dev server (AC-9, AC-16, AC-18, AC-21)
    - [x] Real auth with mocked groups: shared `mockCaller`, roles handlers
          on it, worker start log line (AC-23, AC-24)
- [x] Verify it: `/check verify API client & mock layer`
- [x] Test it: `/test API client & mock layer` spec
      [0006](../specs/0006-api-client-mock-layer/index.md) · code in
      `lib/api/`, `mocks/`, `providers/ApiProvider.tsx`,
      `features/auth/api/`, `features/roles/api/`

### 4. Permissions & route guarding · done · GA

Turns the signed in admin's role and permissions into what they can see. The FRD
says hide, never just disable, and the API is the real gate, so this is one
clean, consistent UI layer. **Done when:** one helper answers "can this admin do
X"; nav items, routes, and action buttons outside the role are hidden; visiting
a forbidden route redirects with an access denied message; Read Only Viewer sees
no write controls anywhere; a permission change reloads what the admin can see.

- [x] Design it (spec): `/architect permissions & route guarding`
- [x] Build it: `/develop permissions & route guarding`
    - [x] Thin thread: permission types, `can()`, session list, `(admin)`
          guard, `/kyc` placeholder, sign in and return via `next` for one
          role (AC-1, AC-2, AC-5 to AC-9, AC-17)
    - [x] Full catalog, every role default, route map, and the stub email to
          role table (AC-3, AC-4, AC-6, AC-16)
    - [x] Deny path, `next` hardening, signed in `/sign-in`, sign out rule
          (AC-6, AC-9 to AC-14)
    - [x] `useCan`, `<Can>`, `setPermissions` live changes, and the full
          seven role pass (AC-2, AC-5, AC-15, AC-8 to AC-17)
- [x] Verify it: `/check verify permissions & route guarding`
- [x] Test it: `/test permissions & route guarding`
- [x] Review it (fresh model): `/check review permissions & route guarding`
- [x] Document it: `/document permissions & route guarding` spec
      [0003](../specs/0003-permissions-route-guarding/index.md) · code in
      `features/permissions/`, `app/(admin)/`

## Slice 6: Clinical command center (shared patterns)

### 17. Realtime updates & admin alerts · needs a decision

How the portal learns about things as they happen, and where admins see them.
Red Zone alerts, device offline, gateway down, FX swings, account lockouts, and
stale queues all land here. The map, device panel, gateway panel, and session
safeguards reuse it. **Done when:** one mechanism delivers live updates to any
screen that subscribes; a header alert center shows an unread count and a list
that links to each source; urgent alerts also show as a toast; when the live
connection drops, screens fall back to polling at the FRD intervals and say so.

- [ ] Design it (spec): `/architect realtime updates & admin alerts`

### 20. Export & download pattern · needs a decision

Many screens export PDF or CSV (eMAR, incidents, wallets, payroll, audit log,
reports, dashboards), and some exports take minutes. One pattern for starting an
export, showing progress, and downloading, set before the first screen needs it.
**Done when:** one export control offers PDF or CSV for the current filters;
long jobs show progress and the large range message; failure shows "Export
failed. Please try again."; an expired link shows "This report has expired.
Please regenerate."

- [ ] Design it (spec): `/architect export & download pattern`
