# 0003. Rationale: permissions and route guarding

Back to the build spec: [index.md](index.md).

## Context

> ⚠️ Premise note: This feature is built before feature 2 (domain types and API contracts) and feature 3 (API client and mock layer). Its own permission catalog and role defaults have no confirmed source yet, because the FRD matrix is not in the repo, and the session is a Redux flag from spec 0002 with no cookie. So this spec assumes the catalog and defaults (marked as such), builds the parts that need neither feature, and leaves the API sides (403 handling, refetch on a permission change) as Follow-up for features 3 and 11. The scope's done line for feature 4 is not fully met until those land.

The portal serves seven admin roles, from Super Admin down to Read Only Viewer, over about 30 screens covering health, identity and payment data. The FRD says controls outside a role are hidden, never just disabled, and the API is the real gate. The UI still has to make the same call everywhere: which nav items, routes and buttons an admin sees. A scattered `role === "KYC_OFFICER"` check in each screen would drift and leak, so one consistent layer is needed before the first real screens (features 6 to 8) are built.

Role management (feature 12) lets a Super Admin build custom roles from grouped permissions and set roles active or inactive. So "what this admin can do" can't be derived from the role name alone. It has to be a set of permissions that the backend will eventually supply for each admin.

The technical ground is Next.js 16 App Router with Redux Toolkit. Spec 0002 keeps the session only in Redux. A refresh signs you out, and the server can't see who is signed in. Next 16 renamed `middleware` to `proxy`, and `forbidden()` / `forbidden.tsx` are still experimental and server side. Both need a session the server can read, which arrives only with the API and feature 11. The project builds Tracer Bullet, and this feature is tagged GA (auth and permissions), so it gets a fresh model review.

Without a decision, each screen invents its own check, Read Only Viewer sees write controls somewhere, and a new page can ship open to every role.

## Options considered

### Option 1: Session permission list, client guard in a route group layout (chosen)

The signed in admin carries `permissions: Permission[]` (`area.action` names). One pure `can()` backs a `useCan` hook and a `<Can>` wrapper. Every protected page sits under `app/(admin)/`, whose layout renders a client `AdminGuard` that checks a fail closed route to permission map, redirects signed out visitors to sign in with a safe `next`, and sends denied admins home with a toast.

**Pros**:
- Works unchanged for custom roles and live permission changes, because only the source of the list changes.
- One place guards every page, and new pages are protected by default (fail closed).
- Builds today with no API and no cookie.

**Cons**:
- Client side only, so a short blank moment appears once the session is fetched, and the server never enforces routes until a cookie exists.
- The route map and the catalog are two lists to keep in step with the pages.

### Option 2: Fixed role to permission table

`can()` looks up the role in a hard coded table, and the session carries only the role.

**Pros**:
- The simplest possible model. No list on the session, and the defaults are in one obvious file.

**Cons**:
- Breaks the day feature 12 ships custom roles. Every check would need rewriting to read a list instead.

### Option 3: Server guard with `proxy.ts` and `forbidden()`

Guard routes on the server before rendering, using Next 16's `proxy` and the `forbidden()` file convention.

**Pros**:
- Protected pages never reach the browser, there's no blank moment, and it's the strongest UI side boundary.

**Cons**:
- Impossible today. The session lives in Redux, so the server can't see it. `forbidden()` is also still experimental. It would mean building a fake cookie session first, which spec 0002 and feature 11 deliberately avoid.

### Option 4: Per page `<RequirePermission>` wrapper

Each page wraps its own content in a permission check, with no route group or map.

**Pros**:
- Explicit at the point of use, with no separate map to maintain.

**Cons**:
- Fails open. A forgotten wrapper means a page any role can open, and nothing warns you.

## Rationale

Option 1 fits the two forces that matter most. Custom roles (feature 12) rule out a role table: Option 2 would be quicker this week and a rewrite in week 3. The session living only in Redux rules out a server guard: Option 3 is the stronger design and the right destination, but it needs a session the server can read, which arrives with feature 11. Option 1 keeps the checking code identical across that change. Only the source of the list moves from the stub to the API, and `proxy.ts` can be added later as an extra layer without removing the client guard.

The route group layout with a fail closed map was chosen over per page wrappers (Option 4) because this is a GA feature guarding health and payment screens. The failure we most want to prevent is a new page that every role can open. Denying unmapped routes, with a development warning, turns that into a loud mistake during the build instead of a silent one in production. The cost is one extra map row per section, which is cheap and also gives feature 6 the data to build its sidebar, so nav and routes cannot disagree.

Smaller calls made in the design conversation follow the same logic. Read Only Viewer is enforced by the catalog (only `.view` names), not by a role special case, so a custom view only role behaves the same. Everyone lands on `/` so the deny redirect can never loop. Signed out visitors return to `next`, which is hardened against open redirects, so deep links from alerts keep working. Nothing is persisted in browser storage, because a GA feature should not ship a second, fake session model. The refresh sign out remains until feature 11.

**Smaller decisions made while writing** (pick, why, runner up):
- **Decide during render, act in an effect.** The guard computes the decision synchronously from Redux and renders `null` unless allowed, so a forbidden page never paints. The redirect and toast run in `useEffect`. Runner up: decide in the effect only, which flashes the page for one frame.
- **`next` built from `window.location.search` in the effect.** This avoids `useSearchParams` in the layout, which would force a Suspense boundary around every protected page. Runner up: `useSearchParams` with Suspense in the layout.
- **A `wasAuthenticated` ref for sign out.** A deliberate sign out should not carry `next`, because the next admin to sign in on that machine should not be sent to the previous admin's page. Runner up: a `signOutReason` field in Redux, which is more state for the same result.
- **Longest whole segment prefix match** in the route map. Section roots cover their detail pages, deeper entries can tighten access, and `/kyc` can never accidentally match `/kycx`. Runner up: exact paths plus globs, which is more to write and easier to get wrong.
- **`PERMISSIONS` as an `as const` tuple** with the union derived from it. One source gives both the type and a list to iterate (role management will need it). Runner up: a string union alone, which can't be iterated.
