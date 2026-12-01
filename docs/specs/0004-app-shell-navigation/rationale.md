# 0004. App shell and portal aware navigation: rationale

The decision record behind [index.md](index.md). `/develop` builds from `index.md` and can skip this file.

## Context

Feature 6 in the scope asks for the frame every screen lives in: a sidebar grouped by area, a header with the admin's name, role and sign out, a home page, a not found page, and a layout that works at laptop widths and by keyboard. Spec 0003 already gives every admin a permission list and a route map that the guard checks, and it asks feature 6 to build the sidebar from that same map so the two can never disagree.

The Figma file has two portals with different sidebars. The Platform frame (`4057:30464`) is for the people who run CareConnect as a service: Tenant Management, Subscriptions & Billing, Platform Monitoring, Support & Escalation, Settings. The Tenant frame (`4057:25970`) is for a care organisation's own admins: People & Care, Visits & Operations, Clinical Management, Finance, Training & Competency, Compliance, Communication, Reports, Settings. The scope, written from the FRD, describes one back office with seven roles and plans only the tenant side screens. The session has a role and permissions but nothing that says which portal an admin belongs to, and "Tenant admin" is not one of the seven roles. Super Admin holds every permission, so permissions alone cannot keep a tenant's Super Admin out of platform pages.

In Figma only Settings expands; the other items are plain links, and most tenant groups never show their sub pages. Most sections are not built yet (only `/kyc` exists), and the header tools (search, notifications, support) belong to features that come much later. The backend has no contract yet, so whatever decides the portal must be a stub that is easy to find and replace.

Without a decision here, `/develop` would have to guess which sidebar each admin gets and which routes sit under each group, and the nav would quietly drift from the guard.

## Options considered

### Option 1: A portal field on the session

`AdminUser` gains `portal: "platform" | "tenant"`. The portal picks one of two nav configs; each route entry lists the portals it belongs to, and the guard checks portal first, then permissions. Until the API sends the portal, the sign in stub picks it from the email.

**Pros**:
- Role and portal stay separate ideas, which is how multi tenant back offices usually work (a Super Admin can exist on either side).
- Nav and guard read one map, so a Tenant Super Admin cannot reach a Platform page even holding every permission.
- Both Figma frames get built now.

**Cons**:
- Invents a session field and four permissions ahead of the API contract; the backend may model it differently.
- Changes the signature of two spec 0003 functions and their tests.

### Option 2: Derive the portal from the role

`SUPER_ADMIN` gets the Platform sidebar, the other six roles get the Tenant sidebar.

**Pros**:
- No new session field; the smallest change.

**Cons**:
- A Super Admin loses nav to every tenant section they hold permissions for (KYC, visits, finance).
- Blocks any future tenant level Super Admin, and ties two separate ideas together so a later split means rework.

### Option 3: Tenant sidebar only for now

Build only the tenant portal for all seven roles; park the Platform sidebar until the scope adds its screens.

**Pros**:
- Matches the scope exactly; no invented permissions.

**Cons**:
- Ignores a Figma frame the engineer asked for, and the portal question comes back later with more code to change.

## Rationale

Option 1 fits the forces best. The Figma file shows two real audiences, and Super Admin's "every permission" default means permissions alone cannot separate them; only an explicit portal does that without breaking the Super Admin's tenant access (Option 2's flaw). Putting the portal on the route entries, not only on the nav, keeps spec 0003's core promise that the guard and the nav read the same map. The cost (two changed signatures, four assumed permissions) is small now and much larger later, and every invented piece is marked `STUB:` or flagged in Follow-up for feature 2 and product to confirm.

The smaller choices follow the Figma and the design system. Only Settings expands because that is what both frames and the Components page show; sections link to their first allowed page, with tabs inside the section, which keeps the sidebar short. Unbuilt pages get a coming soon page each, rather than one catch all route, because a catch all would match every URL and stop unknown URLs from reaching the not found page (spec 0003 AC-12). Denied routes keep spec 0003's redirect and toast, since that behavior is built and tested and it already tells the admin they lack access. The header tools render as honest empty states because the engineer wants the UI complete now, and a control that silently does nothing would fail keyboard and screen reader users. The account menu keeps only identity and Sign out, because profile, settings and docs have no features yet, and switching accounts clashes with one session per admin behind TOTP. Below 1024px the sidebar becomes a drawer using the hamburger and close pair from the Components page, so the content never gets squeezed.

Decisions made in writing (recommended, not asked): the nav lives in `features/shell/nav.ts`; the active item uses the same longest whole segment rule as the route map; icons are the closest `lucide-react` match to the Figma icons (superseded, see *Update 2026-12-01* below) (`docs/design.md` allows one icon set); avatars show initials because there is no image source yet; the Settings open state is not saved, since it opens itself on any settings page.

## Update 2026-12-01: nav icons come from Figma

**Context.** The first build used the closest `lucide-react` glyphs, as spec 0001's "one icon library" rule asks. A side by side with the Figma sidebar (node `4098:22921`) showed the difference plainly: Figma draws its own icon set (Iconsax style line icons), the icons are a lighter grey (#969696) than the labels (#2c2c2c), and the labels themselves were a bluish grey (#344054) in the build. The engineer asked for the nav to match Figma exactly.

**Options considered.**
- *Back to lucide.* Keeps one icon source and spec 0001 untouched. Con: the nav, the most visible surface in the app, never quite matches the design, which is exactly what spec 0001 already listed as a known cost.
- *Figma icons for the nav only (chosen).* The nav matches the design pixel for pixel; every other icon stays lucide. Con: two icon sources, and a new nav entry needs a Figma export instead of a lucide import.
- *Figma icons app wide.* One consistent, faithful set. Con: a cross cutting rewrite of spec 0001; every future icon (table actions, toasts, empty states) waits on a Figma export, which slows every feature for a small visual gain.

**Rationale.** The nav is a fixed, small, rarely changing set (13 components: 11 nav icons and 2 chevrons; the Tenant nav's 10 entries use 9 distinct glyphs, because the wallet appears twice) that every admin sees on every screen, so exact fidelity there is worth a second, tiny icon source. Elsewhere icons are many, varied and added constantly, where lucide's breadth and the speed of a plain import matter more than matching glyphs. Generating the components from the Figma SVGs (paths unchanged, colours to `currentColor`) keeps them honest to the design and still driven by tokens. The icons are decorative (always beside a label), so the light Figma grey is acceptable under spec 0001's contrast rules, and it is recorded as decoration only so nobody later lets an icon carry meaning alone.
