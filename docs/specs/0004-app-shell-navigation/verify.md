# Verify: App shell & role aware navigation · spec 0004 · updated 2026-12-01

_Steps derived from spec 0004 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Sign in at `/sign-in` with any password that meets the rules (for example `Careconnect#2026`) and any 6 digit code except `000000` and `111111`. The email picks the admin (`STUB:`): `platform@careconnect.test` is a Platform Super Admin, `kyc@`, `readonly@`, `clinical@`, `finance@`, `supervisors@`, `support@` (all `@careconnect.test`) are Tenant roles, and any other email is a Tenant Super Admin. A page reload signs you out (the session is not saved yet), so move around by clicking.

## UI / manual

- [x] Sign in as `kyc@careconnect.test` → home shows "Welcome, Stub KYC Officer" and "KYC Officer, Tenant portal"; the sidebar lists only Dashboard and People & Care; one "Your sections" card, People & Care, listing "KYC, Users" → AC-6, AC-17
- [x] As the KYC Officer, click People & Care → lands on `/kyc`; People & Care has the tint, bold text and orange bar; the header shows the People & Care icon and label; tabs "KYC" (current) and "Users" sit above the page → AC-6, AC-7, AC-8, AC-12, AC-19
- [x] Click the Users tab → `/users` shows "Users" as the h1 and "This page is on the way"; the Users tab is now current; the sidebar still marks People & Care → AC-7, AC-18, AC-19
- [x] Open the sidebar account card → the menu shows name, "KYC Officer" and the email, then "Sign out"; Esc closes it and focus returns to the card → AC-10, AC-11
- [x] Open the header avatar ("Account menu for Stub KYC Officer") and choose Sign out → lands on plain `/sign-in` (no `next`) → AC-11, AC-13
- [x] Sign in as `readonly@careconnect.test` → no Settings group and no Platform items in the sidebar → AC-3, AC-6
- [x] Sign in as `someone@careconnect.test` (Tenant Super Admin) → the full Tenant map in Figma order; Training & Competency is missing; no Tenant Management, Billing, Monitoring or Escalation items → AC-5, AC-6
- [x] As the Tenant Super Admin, open Settings, then Staff Configuration → Settings shows a chevron up and stays open; Staff Configuration is current; Organization Settings is not; the header shows "Settings" → AC-7, AC-9, AC-12
- [x] As the Tenant Super Admin, open Settings, then Role Management → the page title is "Role Management" → AC-18
- [x] Sign in as `platform@careconnect.test` → the name reads "Stub Platform Super Admin"; the sidebar shows Dashboard, Tenant Management, Subscriptions & Billing, Platform Monitoring, Support & Escalation and Settings; the home line reads "Super Admin, Platform portal" → AC-2, AC-5, AC-17
- [x] As the Platform Super Admin, open Settings, then Roles → the page title is "Roles" (the Platform label), not "Role Management" → AC-18
- [x] Type in the header search and press Enter → a toast says "Search is coming soon." and nothing else happens → AC-13
- [x] Click the bell → a popover says "No notifications yet" and "New alerts will show up here."; the bell has no unread dot. Click the headset → "Support" and "Help and escalation tools are on the way." → AC-13
- [x] At 900px wide → no fixed sidebar; "Open navigation" opens the drawer; Tab stays inside it; Esc closes it and focus returns to the hamburger; following a link closes it → AC-16
- [x] At 1440 by 700 with the Tenant Super Admin and Settings open → the sidebar stays put while the page scrolls, and only its nav list scrolls → AC-14
- [x] Press Tab once on any page → "Skip to main content" appears top left; Enter moves focus to the main area. Keep tabbing: sidebar, then header, then page, with a visible focus ring each time → AC-14, AC-15
- [x] Navigate between pages with a menu or popover open → the sidebar and header do not flash or remount; only the page content fades in. With reduced motion turned on, there is no fade → AC-14a
- [x] Visit `/does-not-exist` and `/users/123` → the branded "Page not found" page with "Go to dashboard", HTTP 404 → AC-20

## Value sourcing (one step per source)

- [x] Portal: sign in once as `platform@` and once as any other email → the sidebar switches between the two Figma maps → value: which map (`selectPortal`)
- [x] Visibility: compare `kyc@` with `finance@` → each sees only what its permissions open (Finance sees Dashboard, People & Care with only Users, Finance, and Reports; never KYC) → value: which items show (`buildVisibleNav`)
- [x] Active item: on `/settings/sessions`, then `/settings` → Session Management, then Organization Settings is current, never both → value: active item (`findActiveHref`)
- [x] Name and email: sign in as `  KYC@CareConnect.TEST ` → the menu shows the email without the outer spaces, and the name is "Stub KYC Officer" → value: name, email (`selectUser`)
- [x] Role and portal labels: each role shows its label from `ROLE_LABELS` on the card, menu and home; the portal label reads "Tenant" or "Platform" → value: role label, portal label
- [x] Initials: "Stub Platform Super Admin" shows "SA"; "Stub KYC Officer" shows "SO" → value: initials (`initialsOf`)
- [x] Section link: sign in as `finance@` → the Finance item goes to `/finance` (its first visible page) → value: section href (first visible child)

## Commands

- [x] `yarn test --run` → all suites pass (28 files at time of writing) → AC-1 to AC-7, AC-9, AC-11, AC-13, AC-14, AC-17 to AC-19
- [x] `npx tsc --noEmit -p .` → no errors → all
- [x] `yarn lint` → clean, and the contrast check passes → AC-8, AC-15

## Acceptance criteria coverage

- AC-1 portal on session: Platform sign in step, `useVerifyTotpController.test`, `authSlice` selector
- AC-2 stub portal and names: Platform sign in step
- AC-3 Platform permissions excluded from Read Only: `readonly@` step, `catalog.test`
- AC-4 portal scoped routes: `routes.test` (portals block), Tenant Super Admin step
- AC-5 nav maps: Tenant and Platform Super Admin steps, `nav.test`
- AC-6 visibility: KYC Officer, Read Only and Finance steps
- AC-7 active item: People & Care and Settings steps, value sourcing active item
- AC-8 sidebar look: People & Care step
- AC-9 Settings group: Staff Configuration step
- AC-10 account card: account card step
- AC-11 account menu and Sign out: account card and avatar steps
- AC-12 header location: People & Care and Settings steps
- AC-13 header tools: search, bell and headset steps
- AC-14 layout, skip link, sticky sidebar: skip link and scroll steps
- AC-14a fade inside the shell: navigation step
- AC-15 keyboard: Tab order step
- AC-16 drawer: 900px step
- AC-17 home: KYC Officer and Platform steps
- AC-18 coming soon labels: Users, Role Management and Roles steps
- AC-19 section tabs: People & Care and Users tab steps
- AC-20 not found: not found step
