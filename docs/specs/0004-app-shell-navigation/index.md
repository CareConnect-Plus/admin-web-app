# 0004. App shell and portal aware navigation

**Date**: 2026-12-01
**Status**: Accepted

## Summary

This spec decides the frame every protected screen lives in: a sidebar on the left and a header on top, built from the two Figma frames (Platform `4057:30464`, Tenant `4057:25970`). The signed in admin now carries a `portal` (platform or tenant) next to their role. The portal picks which sidebar they get, and their permissions hide every item they cannot open. The sidebar is built from the same route map the guard uses (spec 0003), so the nav and the guard can never disagree. The APIs are not ready, so the portal comes from the sign in stub, the header tools (search, notifications, support) are honest empty stubs, and every section that is not built yet opens a "coming soon" page. The nav icons are the Figma sidebar's own set, exported from Figma; this is the one named exception to spec 0001's "lucide only" icon rule.

## Requirements

**User stories**:
- As an admin, I want a sidebar that lists only the sections I can open so that I never click into a page I am not allowed to see.
- As a Platform Super Admin, I want the platform sections (tenants, billing, monitoring, escalations) so that I can run the whole service, not one care organisation.
- As a tenant admin, I want my care organisation's sections grouped the way I work (people, visits, clinical, finance) so that I find things quickly.
- As any admin, I want to see who I am signed in as, and sign out, from every screen.
- As a keyboard or screen reader user, I want to move through the sidebar, header and page without a mouse.
- As the developer, I want every planned section to open something today so that I can check the nav end to end before each feature lands.

**Acceptance criteria** (the contract):

*Portal on the session*
- **AC-1**: `features/auth/types.ts` exports `type AdminPortal = "platform" | "tenant"`, and `AdminUser` gains a required `portal: AdminPortal`. `authSlice` exports `selectPortal`, returning `user?.portal ?? null`. `features/permissions/catalog.ts` exports `PORTAL_LABELS: Record<AdminPortal, string>` (`"Platform"`, `"Tenant"`).
- **AC-2**: The sign in stub in `useVerifyTotpController` maps `platform@careconnect.test` (trimmed, ignoring case) to role `SUPER_ADMIN` with `portal: "platform"`, id `stub-platform-super_admin` and name `Stub Platform Super Admin`. Every other email keeps its spec 0003 role, id and name, and gets `portal: "tenant"` (so an unknown email is a Tenant Super Admin). The portal is computed in the same `login` payload. Every new or changed stub line carries `// STUB:`.
- **AC-3**: `PERMISSIONS` gains `tenants.view`, `billing.view`, `monitoring.view` and `escalations.view` (42 names in all). Read Only Viewer's defaults are derived (every `.view` name minus `READ_ONLY_EXCLUDED`), so `READ_ONLY_EXCLUDED` gains the same four and Read Only Viewer never holds them. Super Admin's default is `[...PERMISSIONS]`, so it picks up the four with no further change. No other role default changes.
- **AC-4**: Every `ROUTE_PERMISSIONS` entry gains `portals: readonly AdminPortal[]`, exactly as in *Route map* below. `resolveRouteAccess(pathname, permissions, portal)` finds the longest matching entry as before, then returns `"deny"` when `portal` is not in that entry's `portals`, otherwise decides on `access` as before. `resolvePostSignInPath(next, permissions, portal)` passes the portal through. `AdminGuard` and `SignInScreen` read `selectPortal` and pass it. `/` stays open to every signed in admin in both portals (spec 0003 AC-13 still holds).

*Nav config*
- **AC-5**: `features/shell/nav.ts` exports `NAV_CONFIG: Record<AdminPortal, readonly NavEntry[]>`, exactly the two maps in *Nav map* below, in that order. A `NavEntry` is one of: `link` (`label`, `icon`, `href`), `section` (`label`, `icon`, `children`) or `group` (`label`, `icon`, `children`; only Settings). A child is `{ label, href }`. A unit test asserts every `href` in both maps resolves to `"allow"` for a Super Admin of that portal (so every nav item has a route entry).
- **AC-6**: `buildVisibleNav(portal, permissions)` is pure. A child is visible when `resolveRouteAccess(child.href, permissions, portal) === "allow"`. A `link` is visible on the same test. A `section` or `group` is visible when at least one child is visible, and keeps only its visible children. A visible `section` gets `href` = its first visible child's `href`. Examples that must hold: a KYC Officer sees Dashboard and People & Care (KYC, Users); a Read Only Viewer sees no Settings group; a Tenant Super Admin never sees a Platform item; Training & Competency never shows (it has no children).
- **AC-7**: `findActiveHref(pathname, visibleNav)` returns the visible child or link `href` that is the longest whole segment prefix of `pathname` (`/` matches only itself), or `null`. In the sidebar, the active `link`, or the active `section`'s own link, gets `aria-current="page"` and the active styling, so a screen reader hears the current section. Inside the open Settings group, the active child gets them instead and the Settings button keeps the default style. On `/settings/sessions`, Session Management is active and Organization Settings (`/settings`) is not. Route changes do nothing special to focus (the framework default).

*Sidebar*
- **AC-8**: The sidebar matches the Figma frame (row geometry and colours checked against node `4098:22921`): 260px wide, `bg-sidebar`, a right border in `border-sidebar-border`, the `BrandLogo` (`md`) at the top with 24px top and 20px side padding (its wrapper and link are block level `flex`, so no inline baseline gap is added under the 46px logo), then a `nav` labelled "Main" 32px below. Each item sits in an `li` with 2px vertical padding, 8px between items. The item is a `next/link` row: 8px vertical and 24px side padding, a 21px line height (so the row, the active fill and the bar are all 37px), a 20px icon from the Figma set (AC-8a) in `text-sidebar-icon` (graphite 400, #969696, in every state), 8px gap, 16px medium text in `text-sidebar-item` (grey 800, #2c2c2c). Hover uses `bg-accent` (grey 50). The active item uses `bg-sidebar-accent` (brand 50), semibold `text-sidebar-accent-foreground` (ink 900), and a 5px `bg-brand-accent` bar on its right edge (decoration only, the text change and `aria-current` carry the meaning).
- **AC-8a**: `features/shell/icons.tsx` holds the nav icon set, generated from the Figma SVG exports (Tenant sidebar `4098:22921`; `ChartUpIcon` and `HeadsetIcon` from the Platform sidebar `4057:30465`): `PieChartIcon`, `UserGroupIcon`, `WalletIcon`, `HeartBeatIcon`, `GraduatingCapIcon`, `ShieldTickIcon`, `ChatIcon`, `BarChartVIcon`, `SettingsIcon`, `ChartUpIcon`, `HeadsetIcon`, `ChevronUpDownIcon` (20 by 20) and `ChevronUpIcon` (16 by 16). The path `d` data is byte for byte the Figma export. The only other changes are that hard coded fills and strokes become `currentColor` (so the parent's token text colour decides the colour), and each `svg` gets a fixed `width` and `height` (20, or 16 for the chevron). Each renders `aria-hidden="true"` and `focusable="false"` (always next to a visible label) and spreads its props. It exports `type NavIcon`, which `NavEntry.icon` uses. Scope: the nav entries wherever they show (sidebar, header location, home cards) and the two sidebar chevrons. Every other icon in the app stays `lucide-react` (spec 0001).
- **AC-9**: Settings is a `button` with the Figma `ChevronUpIcon` (16px, 2px stroke, `text-foreground`), turned 180 degrees when closed (the turn is skipped under reduced motion) (`aria-expanded`, and `aria-controls` pointing at a `useId` id) that shows or hides its children, indented to 52px, under it. It starts open when one of its children is active, otherwise closed, and the admin can toggle it. The open state is not saved between page loads, and each sidebar instance (desktop and drawer) keeps its own. Top level `section` items have no chevron; they are plain links.
- **AC-10**: The sidebar footer (8px side and 24px bottom padding) holds the account card: a 12px radius button with a `border-sidebar-border` border and 12px padding, with a 40px initials avatar (see *Value sourcing*; a decorative `bg-success` presence dot, `aria-hidden`), the name in 14px semibold, the role label (`ROLE_LABELS`) under it in 14px regular `text-muted-foreground`, and the Figma `ChevronUpDownIcon` (20px) in `text-sidebar-icon-strong` (graphite 600, #565656). Pressing it opens the account menu.

*Account menu*
- **AC-11**: The account menu (a new `components/ui/dropdown-menu.tsx` on Base UI Menu) shows a header block with name, role label and email (plain text, not menu items), a separator, and one item, "Sign out", with a log out icon. Sign out dispatches `logout` then calls `router.replace("/sign-in")` (spec 0003 AC-14), through a new `useSignOut` hook that `SignOutButton` also uses. Enter, Space and the arrow keys work as a standard menu; Esc closes it and returns focus to the trigger.

*Header*
- **AC-12**: The header sits on top of the main column: white, a bottom border, 12px vertical, 24px left and 28px right padding, sticky to the top while the page scrolls. Left: the hamburger (below 1024px only, AC-16), then the current location: the icon and label of the active **top level** entry, never a child, in 16px medium, both in `text-subtle-foreground` (the icon inherits it; it is not the sidebar grey) (Dashboard on `/`, Settings on any settings page, People & Care on `/kyc`, nothing on a page with no active entry). It is plain text, not a heading and not a breadcrumb `nav`. Right: the search box, then a 40px gap, then a group holding the notification and support buttons (2px apart) and the avatar (12px after them).
- **AC-13**: Search is a 36px input with a search icon, placeholder "Search", and `aria-label="Search"`. Pressing Enter shows `notify.info("Search is coming soon.")` and does nothing else (`// STUB:`). The bell is an icon button labelled "Notifications" that opens a popover with the title "No notifications yet" and the line "New alerts will show up here." It shows no unread dot (`// STUB:` until feature 17). The headset is an icon button labelled "Support" that opens a popover with the title "Support" and the line "Help and escalation tools are on the way." (`// STUB:` until feature 32). The avatar is a 40px initials button labelled "Account menu for <name>" that opens the same account menu as the sidebar card, so name, role and Sign out are reachable from the header on every screen. The two triggers own separate menu instances; opening one closes the other through normal outside click handling.

*Layout, keyboard and narrow widths*
- **AC-14**: `app/(admin)/layout.tsx` stays a server component and renders `<AdminGuard><AppShell>{children}</AppShell></AdminGuard>`, so the shell never shows before the guard allows. `AppShell` is a client component. Its first focusable element is a "Skip to main content" link, visible on focus, that moves focus to `<main id="main-content" tabIndex={-1}>`. Inside `<main>`, `AppShell` renders `SectionTabs` (AC-19) and then the page content. The main column has the `bg-muted` (grey 50) fill. At 1024px and up the sidebar is sticky at full viewport height (`h-dvh`) and only its nav list scrolls (`overflow-y-auto`) if it is taller than the screen; no ancestor of the sidebar sets `overflow` or `transform`.
- **AC-14a**: The page fade moves out of the root: `app/template.tsx` is deleted, and `AppShell` wraps only the page content inside `<main>` (below `SectionTabs`) in the same fade, keyed by pathname. The sidebar, header and any open drawer, menu or popover never remount on navigation. Under `prefers-reduced-motion` there is no fade. `/sign-in` loses its fade (acceptable; it is one page).
- **AC-15**: Tab order runs skip link, sidebar, header, main. Every control shows the design system focus ring. Only the drawer traps focus; the menu and popovers close on Esc and return focus to their trigger.
- **AC-16**: Below 1024px the sidebar is hidden and the header shows an icon button labelled "Open navigation". It opens the same sidebar as a left drawer (Base UI Dialog) with a close button labelled "Close navigation". Focus is trapped inside; Esc, the backdrop and the close button close it; it closes after any navigation (an effect on the pathname); focus then returns to the hamburger. The drawer mounts its own sidebar instance, so a second `nav` "Main" exists only while it is open. The hamburger and the fixed sidebar switch purely in CSS at the `lg` breakpoint, so jsdom tests cover the drawer's behaviour and the Playwright check in `/check verify` covers the breakpoint.

*Pages*
- **AC-17**: `app/(admin)/page.tsx` stays a server component and renders a client `HomeWelcome` (`features/shell/components/HomeWelcome.tsx`). It shows a `PageHeader` with the title "Welcome, <name>" and the description "<role label>, <portal label> portal". Under it, a grid of cards, one per visible top level entry except Dashboard, each with the entry's icon (in `text-foreground`, centred in a 40px `bg-brand-tint` circle; not the sidebar grey) and label. A `link` card goes to the link's own `href`; a `section` or `group` card goes to its first visible child's `href`. With no entries it shows an `EmptyState` titled "Nothing to show yet" with the line "Ask your administrator for access to a section." The old `SignOutButton` leaves the home page.
- **AC-18**: `ComingSoonPage` (`features/shell/components/ComingSoonPage.tsx`) is a client component. It takes an `href`, reads `selectPortal`, looks up its label with `navLabelFor(href, portal)` (labels differ by portal: `/roles` is "Role Management" on Tenant and "Roles" on Platform), and renders a `PageHeader` with that label as the page's only `h1`, then an `EmptyState` titled "This page is on the way" with the line "<label> is being built. Check back soon." Each unbuilt child or link `href` in *Nav map* gets a server component `app/(admin)/<path>/page.tsx` that renders only `<ComingSoonPage href="<path>" />`. `/kyc` is already built and is not touched; it keeps its own `PageHeader`.
- **AC-19**: `SectionTabs` is rendered once, by `AppShell` at the top of `<main>` (AC-14), above every page's own `PageHeader`. For the active `section` it renders a `nav` labelled "<section label> pages" holding a row of links, one per visible child, with `aria-current="page"` on the active one. It reuses the look of `components/ui/tabs.tsx` (classes only) but is links, never `role="tablist"`. It renders nothing for a `group` (Settings), for a plain `link`, or when the section has only one visible child. Example: a KYC Officer on `/kyc` sees KYC and Users tabs.
- **AC-20**: `app/not-found.tsx` is a branded server component page outside the shell (it renders inside the root layout's providers): the `BrandLogo`, an `h1` "Page not found", the line "The page you are looking for does not exist or has moved.", and a button link "Go to dashboard" to `/`. Any URL with no page file shows it, including deep URLs under a mapped section such as `/users/123` or `/settings/foo` (the guard never sees them). A signed out visitor who follows "Go to dashboard" is sent to sign in by the guard as usual. A route the admin cannot open (wrong permission or wrong portal) keeps spec 0003's behavior: redirect to `/` with the toast "You do not have access to that page."

## Decision

**Chosen option**: Option 1: A portal field on the session, with one nav config per portal filtered through the route map.

The session carries `portal` beside `role`; the portal picks `NAV_CONFIG[portal]`, and `resolveRouteAccess` (now portal aware) filters it, so the sidebar, the home page, the section tabs and the guard all read one source of truth.

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (client state only, no persistence):

| Type | Fields | Notes |
|---|---|---|
| `AdminUser` (change) | `+ portal: AdminPortal` (required) | from the session; `STUB:` from the sign in email until the API sends it |
| `RoutePermission` (change) | `+ portals: readonly AdminPortal[]` (required, non empty) | one entry may serve both portals |
| `NavEntry` (new) | `kind: "link" \| "section" \| "group"`, `label: string`, `icon: NavIcon` (AC-8a), `href?: string` (link only), `children?: NavChild[]` (section, group) | static config in `features/shell/nav.ts` |
| `NavChild` (new) | `label: string`, `href: string` | every `href` has a route entry (AC-5) |
| `VisibleNavEntry` (derived) | as `NavEntry`, children filtered, `href` set on sections | computed per render by `buildVisibleNav`, never stored |

**Route map** (replaces spec 0003's table; `T` = tenant, `P` = platform):

| Path | Access | Portals |
|---|---|---|
| `/` | signed in | T, P |
| `/kyc`, `/users`, `/supervisors`, `/intake`, `/plans`, `/visits`, `/incidents`, `/emar`, `/matching`, `/devices`, `/finance`, `/payroll`, `/fx`, `/gateways`, `/audit`, `/reports`, `/analytics`, `/tickets` | unchanged (`<area>.view`) | T |
| `/roles` | `roles.view` | T, P |
| `/admins` | `admins.view` | T, P |
| `/settings` (also covers `/settings/sessions`, `/settings/staff`, `/settings/notifications`) | `config.view` | T, P |
| `/tenants` | `tenants.view` | P |
| `/billing` | `billing.view` | P |
| `/monitoring` | `monitoring.view` | P |
| `/escalations` | `escalations.view` | P |

**Nav map** (icons are the Figma set in `features/shell/icons.tsx`, AC-8a; Visits & Operations and Finance share the wallet icon, exactly as the Figma sidebar draws them):

Tenant:
| Entry | Kind | Icon | Children (label, href) |
|---|---|---|---|
| Dashboard | link `/` | `PieChartIcon` | |
| People & Care | section | `UserGroupIcon` | KYC `/kyc` · Users `/users` · Supervisors `/supervisors` |
| Visits & Operations | section | `WalletIcon` | Visits `/visits` · Incidents `/incidents` · Matching `/matching` · Devices `/devices` |
| Clinical Management | section | `HeartBeatIcon` | Intake `/intake` · eMAR `/emar` |
| Finance | section | `WalletIcon` | Overview `/finance` · Payroll `/payroll` · FX rates `/fx` · Gateways `/gateways` · Plans `/plans` |
| Training & Competency | section | `GraduatingCapIcon` | none yet (hidden by AC-6) |
| Compliance | section | `ShieldTickIcon` | Audit log `/audit` |
| Communication | section | `ChatIcon` | Support tickets `/tickets` |
| Reports | section | `BarChartVIcon` | Reports `/reports` · Analytics `/analytics` |
| Settings | group | `SettingsIcon` | Role Management `/roles` · User Management `/admins` · Session Management `/settings/sessions` · Staff Configuration `/settings/staff` · Notification Settings `/settings/notifications` · Organization Settings `/settings` |

Platform:
| Entry | Kind | Icon | Children (label, href) |
|---|---|---|---|
| Dashboard | link `/` | `PieChartIcon` | |
| Tenant Management | link `/tenants` | `UserGroupIcon` | |
| Subscriptions & Billing | link `/billing` | `WalletIcon` | |
| Platform Monitoring | link `/monitoring` | `ChartUpIcon` | |
| Support & Escalation | link `/escalations` | `HeadsetIcon` | |
| Settings | group | `SettingsIcon` | Roles `/roles` · Users `/admins` · Sessions `/settings/sessions` · Staff `/settings/staff` · Notification `/settings/notifications` · Organization Settings `/settings` |

**Sidebar tokens** (added to `app/globals.css`; the Figma foreground neutrals the grey scale did not hold):

| Token | Value | Use |
|---|---|---|
| `graphite-400` (palette) | #969696 (Figma fg-quaternary 400) | source for `sidebar-icon` only |
| `graphite-600` (palette) | #565656 (Figma fg-tertiary 600) | source for `sidebar-icon-strong` only |
| `sidebar-item` | grey 800 (#2c2c2c, Figma text-secondary 800) | nav labels |
| `sidebar-icon` | graphite 400 | nav icons; about 2.9:1 on white, so decoration only, never the only signal |
| `sidebar-icon-strong` | graphite 600 | account card chevrons |

`design/contrast-pairs.json` holds `sidebar-item` on `sidebar` and on `accent`, `sidebar-accent-foreground` on `sidebar-accent` (all 4.5), and `sidebar-icon-strong` on `background` (3). `sidebar-icon` is left out on purpose (decorative). The palette steps are named `graphite`, not `neutral`, because `neutral` is already a status tone and a Tailwind default scale.

Coming soon pages (AC-18), 27 files: `/users`, `/supervisors`, `/visits`, `/incidents`, `/matching`, `/devices`, `/intake`, `/emar`, `/finance`, `/payroll`, `/fx`, `/gateways`, `/plans`, `/audit`, `/tickets`, `/reports`, `/analytics`, `/roles`, `/admins`, `/settings`, `/settings/sessions`, `/settings/staff`, `/settings/notifications`, `/tenants`, `/billing`, `/monitoring`, `/escalations`.

**State transitions**: none (no entity lifecycle). UI state only: Settings open or closed (AC-9), drawer open or closed (AC-16), menu and popovers open or closed.

**API surface**: none yet. Everything the shell shows comes from the session already in Redux. When the API lands, the session payload must carry `portal` (Follow-up).

| Interface | Kind | Inputs | Outputs | Errors |
|---|---|---|---|---|
| `resolveRouteAccess` | function (change) | `pathname`, `permissions`, `portal` | `"allow" \| "deny" \| "unmapped"` | none; bad escape is `"deny"` |
| `resolvePostSignInPath` | function (change) | `next`, `permissions`, `portal` | safe path | none; falls back to `/` |
| `buildVisibleNav` | function (new) | `portal`, `permissions` | `VisibleNavEntry[]` | none |
| `findActiveHref` | function (new) | `pathname`, `VisibleNavEntry[]` | `string \| null` | none |
| `navLabelFor` | function (new) | `href`, `portal` | the child or link label in that portal's map | throws in development if the href is not in that map |
| `useSignOut` | hook (new) | none | `() => void` | none |

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Sidebar | which map | `NAV_CONFIG[selectPortal]` |
| Sidebar | which items show | `buildVisibleNav` over `ROUTE_PERMISSIONS` and `selectPermissions` |
| Sidebar, header | active item, location label and icon | `findActiveHref(usePathname(), visibleNav)`, then its top level entry |
| Account card, menu, header avatar | name, email | `selectUser` (`name`, `email`) |
| Account card, menu, home | role label | `ROLE_LABELS[user.role]` (spec 0003) |
| Home | portal label | `PORTAL_LABELS[user.portal]` (AC-1) |
| Avatars | initials | derived from `name`: first letter of the first and last words, upper case (one word gives one letter; an empty or blank name gives "?") |
| Avatars | image | none (no image source exists); initials only until the API sends an avatar URL |
| Section link | where it goes | first visible child `href` (AC-6) |
| Coming soon page | title | `navLabelFor(href, selectPortal)` from `NAV_CONFIG` |
| Section tabs | which tabs, which is current | the active section's visible children and `findActiveHref` |
| Header tools | popover and toast copy | fixed copy in AC-13 (`STUB:`) |
| Portal | platform or tenant | `STUB:` email rule (AC-2) until the session API sends it |

**Key invariants**:
- The sidebar never lists an item the guard would deny: both call `resolveRouteAccess` with the same `permissions` and `portal`.
- Every nav `href` has a route entry (AC-5 test), so adding a nav item without a route entry fails the test suite, not production.
- `/` is in both portals and open to any signed in admin, so the deny redirect can never loop.
- A Platform route is never reachable from the Tenant portal, whatever the permissions (portal check comes first).
- Write controls in the shell: none. Sign out is not permission gated.

**Security model**: The shell is a convenience, not a security boundary (spec 0003): the API checks every call, including the portal. Portal scoping in `ROUTE_PERMISSIONS` stops a Tenant Super Admin (who holds every permission) from opening Platform pages in the UI. The account menu shows the admin's own email only. No new data leaves the client.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: a Tenant KYC Officer signs in, sees Dashboard and People & Care, opens People & Care, lands on `/kyc` with KYC active and tabs for KYC and Users, opens the account menu and signs out to `/sign-in`, verifies **AC-6**, **AC-7**, **AC-11**, **AC-19**
- Portal: `platform@careconnect.test` sees exactly the Platform map; a Tenant Super Admin typing `/tenants` is sent home with the access toast, verifies **AC-2**, **AC-4**, **AC-20**
- Active match: on `/settings/staff`, Staff Configuration is active, Settings is open, Organization Settings is not active, verifies **AC-7**, **AC-9**
- Narrow width: at 900px the drawer opens from the hamburger, traps focus, closes on Esc and after navigating, verifies **AC-16**
- Not found: `/does-not-exist` shows the branded not found page, verifies **AC-20**
- Read Only Viewer: no Settings group, no Platform items, verifies **AC-3**, **AC-6**

## Build plan

Tracer Bullet: first one real thread (portal on the session through the route map into a working sidebar and sign out), then thicken one strand at a time.

1. Add `AdminPortal`, `portal` on `AdminUser`, `selectPortal`, `PORTAL_LABELS`, the stub email rule, the four Platform permissions, and portal scoped `ROUTE_PERMISSIONS` with the new `resolveRouteAccess` and `resolvePostSignInPath` signatures; update `AdminGuard` and `SignInScreen`. Update the tests this breaks: `catalog.test.ts` (38 becomes 42), `routes.test.ts`, `AdminGuard.test.tsx`, `SignInScreen.test.tsx`, `useVerifyTotpController.test.tsx`, `authSlice.test.ts`, `useCan.test.tsx`, `Can.test.tsx`, and every test that dispatches `login` (it now needs `portal`), satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**
2. Add `features/shell/nav.ts` (`NAV_CONFIG`, `buildVisibleNav`, `findActiveHref`, `navLabelFor`) with unit tests, including the every href resolves test, satisfies **AC-5**, **AC-6**, **AC-7**
3. Thin thread: `AppShell` with the sidebar (logo, items, active state, Settings group, account card), `dropdown-menu.tsx`, the account menu with Sign out through `useSignOut`, and the header with the location label and avatar; wire it into `app/(admin)/layout.tsx`; move the fade from `app/template.tsx` into `<main>` and delete the template, satisfies **AC-8**, **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-14**, **AC-14a**
4. Pages: `HomeWelcome` and its section cards, `ComingSoonPage`, `SectionTabs` in the shell, and the 27 placeholder page files; drop `SignOutButton` from home. Rewrite `app/(admin)/layout.test.tsx` to assert the shell renders for a signed in admin (a `nav` named "Main" and the "Welcome, <name>" heading) and Sign out sits in the account menu, satisfies **AC-17**, **AC-18**, **AC-19**
5. Header tools: search with the toast stub, the notification and support popovers, satisfies **AC-13**
6. Narrow widths: the hamburger and the drawer below 1024px, satisfies **AC-16**
7. `app/not-found.tsx`, satisfies **AC-20**
8. Keyboard and screen reader pass: skip link, tab order, focus return, landmarks (the 38 to 42 count in `features/permissions/AGENTS.md` is left to `/sync`), satisfies **AC-14**, **AC-15**
9. Figma icon set and sidebar polish: generate `features/shell/icons.tsx` from the Figma SVG exports (check the path data matches), switch `NavEntry.icon` to `NavIcon`, add the sidebar tokens and contrast pairs, and match the Figma row geometry (37px rows, no logo baseline gap), satisfies **AC-8**, **AC-8a**, **AC-9**, **AC-10**

## Consequences

**Positive**:
- One map drives the guard, the sidebar, the home cards and the section tabs, so nav and access cannot drift.
- Both Figma portals work today, and switching portals in the stub is one email.
- Every later feature only replaces a placeholder page; the nav is already in place.

**Negative / tradeoffs**:
- `resolveRouteAccess` and `resolvePostSignInPath` change signature, so spec 0003's code and tests change in this feature.
- Four Platform permissions and a `portal` field are invented ahead of any API contract. If the backend models portals differently (for example a tenant id, or separate apps), this needs another pass.
- 27 placeholder page files exist until their features land.
- The app now has two icon sources: lucide everywhere, and the Figma set in the nav. A new nav entry needs a Figma export run through the same generation (paths unchanged, fills to `currentColor`), not a lucide pick.
- The nav icon grey (#969696) is below 3:1 on white, so a nav icon can never carry meaning on its own; the label always does.
- The Settings chevron renders `foreground` (#0d0d0d), not Figma's pure black, because the palette has no black.
- The header tools look finished but do nothing yet, which could confuse a demo audience; the empty states say so plainly.

**Neutral**:
- Figma's tenant account card shows the organisation ("Bright Care") and an image avatar; this spec shows the admin's own initials and role, because there is no organisation or avatar source yet.
- Figma's account menu items (View profile, Account settings, Documentation, Switch account, Add account) are left out on purpose.

## Follow-up

- [ ] Feature 2 (domain types): confirm `portal` on the session payload with the backend, and how a tenant is identified, then remove the `STUB:` email rule.
- [ ] Run `/scope` to add Platform features (Tenant Management, Subscriptions & Billing, Platform Monitoring, Support & Escalation) and Training & Competency, Session Management, Staff Configuration and Notification Settings; this also closes spec 0001's open follow up about the two portals.
- [ ] Product: confirm the four new Platform permission names and that tenant roles never hold them.
- [ ] Spec 0002 follow up "role based home": this spec settles it as one welcome page for every role (AC-17); tick it there when this ships.
- [ ] After the build, run `/sync` so `features/permissions/AGENTS.md` records the portal check and a new `features/shell/AGENTS.md` records the nav config rules (every nav href needs a route entry; adding a section means updating both maps).
- [ ] Features 17 and 32 replace the notification and support stubs; a later spec decides what Search searches.
- [ ] Designer: Visits & Operations reuses Finance's wallet icon in Figma (built as drawn). Confirm, or supply its own icon and regenerate it.
- [ ] `docs/design.md` is stale in two places: principle 6 (line 43) says "one icon set (`lucide-react`)", and the tokens note (line 130) says the sidebar tokens are not designed yet and feature 6 settles them. Add the nav icon exception, the `graphite` palette steps and the five sidebar token rows from *Sidebar tokens* (the next `/develop` that touches design.md, or `/sync`; `/architect` does not edit design.md).
- [ ] `verify.md` has no step for AC-8a; add one (icons match the Figma sidebar, #969696 icons, #2c2c2c labels, 37px active row) on the next `/check verify` or `/develop` run.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).
