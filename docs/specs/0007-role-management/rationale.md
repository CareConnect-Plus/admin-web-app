# 0007. Role management: rationale

The decision record behind [index.md](index.md). `/develop` builds from index.md
and can skip this file.

## Context

The FRD gives Super Admin (platform portal) and Tenant Admin (tenant portal) the
power to define roles: named bundles of Read, Write and Configure access per
module. Everything else in the portal reads from these roles. Feature 4 turns an
admin's role into a permission list, and the guard and nav hide what the list
does not allow. So a mistake here is an access control mistake: an admin
stripped of access by accident, a role granting write access to pages it cannot
open, or an admin locking themselves out with no other admin able to fix it.

Three sources describe this feature, and they disagree. The scope row
(feature 12) asks for list, create, edit, clone, status, grouped expandable
permissions, a summary before save, an in use delete block, and a "being edited
by" warning, for Super Admin only. The Figma has twelve frames across both
portals: list (empty and filled), create, details, edit and two delete dialogs,
with a flat module matrix and no clone, summary or lock. The backend contract
already serves the full roles surface on both `/sys` and `/tenant`, including
`editable` and `deletable` flags for the built in role, but has no clone or lock
endpoint. Its `/roles/summary` points to the wrong schema (the sessions
`Summary`, apparently two backend classes with one name), so the stat card
fields are untyped.

The engineer asked for a pixel perfect build from the Figma. The project also
has a binding design system (`docs/design.md`) whose rules some frames break: a
greyed out Save, controls shown on a built in role the API will refuse, and a
few copy slips. The route guard (spec 0003) matches whole segment path prefixes
with no wildcard. The assumed tenant module keys in
`features/permissions/modules.ts` do not match the eleven modules the Figma and
the API show.

The deadline is end of January 2027 for one developer, and this feature is GA
tier (a fresh model review and docs after build). Leaving it undecided means
`/develop` would have to guess which source wins on every screen.

## Options considered

### Option 1: Dedicated pages per the Figma, one shared screen set for both portals

List, details, create and edit are each their own route under
`app/(admin)/roles/`, sharing components and one API module, with the portal
chosen only by `adminPath` and the module list from the server.

**Pros**:

- Matches the Figma one to one, which is what the engineer asked for.
- Each page has a real URL, so links, refresh, back button and route permissions
  all work naturally.
- The second portal costs almost nothing.

**Cons**:

- Four pages and a form with unsaved changes handling is more code than a modal.
- The edit URL has to bend around the route map (`/roles/edit/{id}`).

### Option 2: Editor in a side drawer over the list

Create and edit open in a drawer over the list, and details also open in the
drawer.

**Pros**:

- Fewer routes and no breadcrumb plumbing; the list stays in view.

**Cons**:

- Does not match the Figma, which shows full pages with breadcrumbs.
- An 11 row matrix plus three fields is cramped in a drawer, and deep links to a
  role are lost unless the drawer is also put into the URL.

### Option 3: Details page with an inline edit mode

One page per role that flips between read only and editable; create is a
separate page.

**Pros**:

- One less page; the matrix component is shown in one place.

**Cons**:

- The Figma has separate details and edit frames with different breadcrumbs and
  actions.
- Mixing read and edit state on one route makes the permission split (read to
  view, configure to edit) harder to enforce by route.

## Rationale

Option 1 wins because the engineer asked for pixel perfect fidelity to frames
that already show separate pages, and because route level separation lines up
with the permission model: view pages need `ACCESS_MANAGEMENT.read`, form pages
need `ACCESS_MANAGEMENT.configure`, and the guard enforces that with no per
component checks. The extra code is ordinary Formik and React Query work the
project has patterns for.

The engineer settled the source conflicts: build what the Figma and the API both
support, and move clone, the summary and the lock to a later feature. This
avoids inventing UI with no design and an edit lock with no endpoint. On
conflicts between Figma and design.md, Figma rules layout and copy, and
design.md rules behaviour, accessibility and tokens. That is why Save is never
greyed out and built in roles show blocked controls with a reason (design.md:
record state blocks get `DisabledReason`; only permissions hide).

The smaller calls, and why:

- **Matrix rows from `GET /roles/modules`** (engineer's pick). It is the only
  source that matches the Figma's eleven tenant modules; the static list is
  wrong. Runner up: fix `TENANT_MODULES` first, deferred because it moves every
  tenant route guard.
- **Write and Configure need Read** (engineer's pick). A role that can write to
  a page it cannot open is a support ticket waiting to happen. Runner up:
  independent flags, as `modules.ts` assumes.
- **Description required** (engineer's pick), because every card and header
  shows it.
- **Status switch acts straight away, confirming only a deactivation with
  holders** (engineer's pick). It puts friction only where someone loses access.
- **Warn, then allow, on self lockout** (engineer's pick). Blocking could leave
  a lone Super Admin unable to fix their own role. Refreshing `/auth/me` after
  any change to your own role keeps the nav honest at once, instead of waiting
  for feature 11.
- **Stat cards from `/roles/summary` with an ASSUMED local type** (engineer's
  pick). The endpoint exists and is the cheapest correct source; the type is the
  only guess and the first slice checks it against the live server. Runner up:
  derive two of three counts from list calls, which still leaves Assigned Users
  unsourced.
- **After create, back to the list** (engineer's pick), where the new card
  shows.
- **Edit route at `/roles/edit/{roleId}`** (decided here). The route map matches
  whole segment prefixes, so a dynamic `/roles/{id}/edit` cannot get its own
  `configure` entry without adding wildcard matching to the shared guard (spec
  0003 code, GA risk). A static `/roles/edit` prefix works today; UUIDs never
  equal "edit", so it cannot collide with `/roles/{roleId}`. Runner up: add a
  `[param]` segment wildcard to `matches()` in a separate guard change.
- **Last write wins on concurrent edits** (decided here). There is no lock
  endpoint, and a client only check would give false comfort. The lock is
  enrolled as later work.
- **Card fully clickable through the "View role" link** (decided here). One tab
  stop per card and a larger target, with the visible link as the accessible
  name.
- **Admins dialog list from `GET /roles/{roleId}/users`** (engineer's pick). The
  contract says this endpoint exists for exactly this card.
