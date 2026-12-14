# 0008. Session management on both portals, built to the Figma frames

**Date**: 2026-12-10 **Status**: In Progress

Amended by [0009](../0009-tenant-settings-access/index.md): on the tenant portal,
`ACCESS_MANAGEMENT` and `SYSTEM_CONFIGURATION` grants come from the built in
Tenant Admin role.

## Summary

This spec builds Session Management under Settings: a screen where a Super Admin
(platform portal) or a Tenant Admin (tenant portal) sees who is signed in, opens
one session, changes how long it may sit idle, and ends it. The backend for this
already exists on both portals, so the screens go straight onto the real API,
with mock handlers beside them like every other group. Layout, spacing and copy
follow the Figma frames; type sizes, control sizes and colours follow
`docs/design.md`, the same rule role management uses. It also checks the app
wide toast against its frame and fixes any gap in the one shared component.

## Requirements

**User stories**:

- As a Super Admin or Tenant Admin, I want to see every session in my portal and
  who owns it, so that I can spot access that should not be there.
- As a Super Admin or Tenant Admin, I want to end a session at once, so that a
  lost laptop or a departing staff member loses access straight away.
- As a Super Admin or Tenant Admin, I want to set a shorter or longer idle
  timeout on one session, so that a risky session ends sooner or a long task is
  not cut off.
- As an admin who may only view access settings, I want to see sessions without
  any controls I cannot use.
- As any admin, I want my own session marked, so that I never try to end it by
  mistake.

**Acceptance criteria** (the contract):

_Session list (`/settings/sessions`)_

- **AC-1**: `/settings/sessions` shows the title "Session Management", the
  description "Monitor active user sessions across your organization and
  terminate sessions when necessary.", and three metric cards, Active Sessions,
  Unique Users and Sessions Terminated Today, filled from
  `GET sessions/summary`. It works on both portals, with `adminPath` choosing
  `/sys` or `/tenant`. The platform portal never sends `scope` (so the backend
  default, platform sessions only, applies).
- **AC-2**: Segment tabs All, Active and Inactive send `status` `ALL`, `ACTIVE`
  and `ENDED`. All is the default. The tab lives in the URL; changing it resets
  the page to 1.
- **AC-3**: The table has the columns User (full name over email), Role, Device,
  IP Address, Last Activity and Status. Last Activity uses `formatActivityTime`
  ("2 mins ago"). Status is a dot badge: green "Active", or neutral "Logged
  out", "Expired", "Terminated" or "Revoked" (the specific ended status, not one
  "Inactive"). A row with no full name shows the email as the main line; a
  missing role, device or IP shows "Not recorded" in muted text. No avatar is
  shown (`avatarUrl` is unused). There is no Organization column. The whole row
  links to `/settings/sessions/<sessionId>`.
- **AC-4**: The caller's own session (`current: true`) shows a neutral "This
  device" badge beside the name, in the list and on details.
- **AC-5**: A search input sits left of the Filters button with the placeholder
  "Search by email, session ID, IP or device" and a 100 character limit. It is
  its own nuqs URL key `q` (not a table filter, so it adds nothing to the
  Filters count), debounced 300 ms, trimmed, sent as `search` only when not
  empty, and resets the page to 1.
- **AC-6**: The Filters popover holds one field, "Ended status" (Logged out,
  Expired, Terminated, Revoked), stored as the table filter `endedStatus`. The
  status sent is `endedStatus` when set, else the tab's value (AC-2). Applying a
  value also sets the tab to Inactive, in one URL update. Choosing the All or
  Active tab clears `endedStatus` in the same update. A URL holding both a non
  Inactive tab and `endedStatus` is normalised to the Inactive tab. The Filters
  button's count is the filter count only (never the tab). Clear in the popover
  removes `endedStatus` and stays on Inactive (`ENDED`); Clear filters in the no
  results panel returns to All with no search and no filter. These rules live in
  one wrapper hook, `useSessionListParams`, over `useTableParams`.
- **AC-7**: Ten rows per page. Previous and Next with "Page X of Y" on the
  right, as in the frame; the page lives in the URL (1 based in the URL, 0 based
  on the wire). Previous is blocked on page 1 and Next on the last page. With
  zero pages it reads "Page 1 of 1" with both blocked. A URL page past the end
  is clamped with the table's `clampPage`.
- **AC-8**: States: skeleton rows on first load; on later loads the previous
  rows stay with the table's busy bar. With no search, no filter, the default
  tab, and `totalItems` 0 in the response, the empty panel shows: the sessions
  icon, "No active sessions" and "There are currently no active user sessions in
  your organization. Active sessions will appear here when users sign in.", with
  no button. Otherwise zero rows show the design.md no results panel with Clear
  filters. A failed list shows the inline error panel with Retry. The metric
  cards show skeletons while loading; if the summary fails they show the
  design.md inline error with Retry in place of the cards.
- **AC-9**: The list and the summary refetch every 30 seconds
  (`refetchInterval: SESSIONS_REFETCH_MS`, `refetchIntervalInBackground: false`)
  while the browser tab is visible, and not while it is hidden; coming back to
  the tab refetches once (`staleTime` 30 seconds). The details query refetches
  the same way while the session is `ACTIVE` and stops once it has ended.
  Relative times ("2 mins ago") re-render on a 30 second clock tick, even when
  the data did not change.

_Session details (`/settings/sessions/<sessionId>`)_

- **AC-10**: The page shows the breadcrumb settings icon › "Sessions" (link to
  the list) › "Session details", the title "Session Details", and the
  description "Review this session's activity, device information and timeout
  settings." The top card shows the full name (or email), the email, the status
  badge (AC-3) and the "This device" badge (AC-4), then a three column grid:
  Role, Browser & operating system (`device`; `userAgent` is not shown), Last
  activity, Organization, IP address, Session ID. Missing values show "Not
  recorded". (`organisationName` is non-nullable in the API, so it is never
missing; the other grid values are.)
- **AC-11**: A "Terminate session" button (danger outline, X icon) sits right of
  the title only when the session is `ACTIVE`, is not the caller's own, and the
  caller holds `ACCESS_MANAGEMENT.configure`. Otherwise it is not rendered.
- **AC-12**: Terminate opens the danger confirm dialog: trash icon, "Terminate
  session?", "Are you sure you want to terminate this user's active session?
  They will be signed out immediately and will need to log in again.", and the
  buttons Cancel and "Terminate session". Confirming calls
  `POST sessions/<id>/terminate`; the confirm button shows its pending state and
  ignores further clicks until the call settles. Before the call, in-flight
  details queries for this session are cancelled so an older refetch cannot
  overwrite the result. On success the dialog closes, the details cache is set
  from the response's `session`, the list and summary are invalidated, the page
  shows the ended view (AC-16) in place, and `notify.success` shows "Session
  terminated successfully" with "The user's session has been ended. They will
  need to sign in again to continue."
- **AC-13**: For an `ACTIVE` session and a caller with
  `ACCESS_MANAGEMENT.configure`, the "Session timeout duration" card shows
  "Automatically sign out this session after a period of inactivity." and two
  radio cards: "Platform default" with "<defaultIdleTimeoutMinutes> minutes of
  inactivity" and a "Default" badge, and "Override for this session" with a
  number input that has a "Minutes" suffix. The input renders inside the
  Override card but outside its label (a new content slot on `RadioCardOption`),
  so clicking or typing in it never toggles the radio and it is not part of the
  radio's name. The form has two Formik fields, `mode` (`default` or `override`)
  and `minutes`. It opens with `mode` `override` when `idleTimeoutOverridden` is
  true, else `default`, and `minutes` = `idleTimeoutMinutes`. Switching radios
  never clears `minutes` (it keeps the last typed value). The input is blocked
  while `mode` is `default`; that is form state, not a permission, so it is
  allowed under AC-18. The footer reads "Current effective timeout: N minutes ·
  Expires <time>", where N is `idleTimeoutMinutes` and the time is `expiresAt`
  through `formatTime`, or `formatDateTime` when the new
  `isTodayInLagos(expiresAt)` helper in `lib/format.ts` is false. When
  `expiresAt` is null, "· Expires <time>" is left out.
- **AC-14**: The override must be a whole number from 5 to 720 (from
  `LIMITS.session.idleTimeoutMinutes`), else "Enter a timeout between 5 and 720
  minutes." shows on blur or submit, checked only while `mode` is `override`.
  "Save Changes" is blocked by state only, with the design.md "No changes yet"
  reason, until the form differs from the baseline (`idleTimeoutOverridden`,
  `idleTimeoutMinutes`) from the server. Picking Override with the same number
  as the default is a change and can be saved. Saving sends
  `PATCH sessions/<id>/timeout` with `minutes`, or `null` for Platform default,
  after cancelling in-flight details queries. On success the details cache is
  set from the response, the form resets to it, and `notify.success` shows
  "Session timeout updated" with "This session now signs out after N minutes of
  inactivity." If the response's `status` is not `ACTIVE`, the ended view
  (AC-16) shows from the same cache and no success toast shows. A 400
  `INVALID_TIMEOUT` puts the message on the field, using `details.min` and
  `details.max`, falling back to `LIMITS.session.idleTimeoutMinutes` when
  `details` is missing.
- **AC-15**: A caller without `ACCESS_MANAGEMENT.configure` sees the timeout
  card read only: the description, "Signs out after N minutes of inactivity"
  with the "Default" or "Override" badge, and the footer. No radios, input or
  Save.
- **AC-16**: An ended session shows no Terminate and no timeout card. In the
  timeout card's place a "Session ended" card shows Ended at (`formatDateTime`),
  Reason ("Signed out", "Idle or time limit reached", "Terminated by an admin",
  "Password reset", "Account disabled", or "Not recorded" when `endedReason` is
  null) and Ended by (only when `endedBy` is present, shown as the API sends
  it).
- **AC-17**: Failures. A 409 `SESSION_NOT_ACTIVE` on terminate or save shows
  `notify.info` "This session has already ended.", closes the dialog, and
  refetches the details so the ended view shows. A 409
  `CANNOT_TERMINATE_OWN_SESSION` (a stale `current` flag) shows `notify.error`
  "You cannot end your own session.", closes the dialog and refetches the
  details. A 404 `SESSION_NOT_FOUND` on details, terminate or save shows the
  state panel "This session no longer exists" with a "Back to Sessions" link. An
  unexpected 400 on the list (`INVALID_STATUS`) shows the table's error panel.
  Any other failed terminate or save shows `notify.error` "Could not terminate
  session" or "Could not update timeout" with `messageOf(error)`; a failed
  terminate keeps the dialog open (design.md action contract).

_Access, fidelity and shared pieces_

- **AC-18**: Both pages need `ACCESS_MANAGEMENT.read` on both portals (the
  existing `/settings/sessions` entry in `ROUTE_PERMISSIONS`, which also covers
  the details path). Terminate and the editable timeout card are wrapped in
  `<Can permission="ACCESS_MANAGEMENT.configure">`. On the tenant portal these
  names come from the built in Tenant Admin role (spec 0009). Permissions hide
  controls, never disable them.
- **AC-19**: At 1440 pixels wide each screen matches its Figma frame in layout,
  spacing and copy. Type sizes, control sizes, radius, shadows and colours
  follow `docs/design.md` and the shared components (the same rule as spec
  0007). Deliberate differences: the empty state has no button and its body
  starts "There are", the search input and the "This device" badge are added,
  ended statuses are named, the timeout footer gains "Expires", and the
  "Operations Manger" fixture text reads "Operations Manager".
- **AC-20**: The toast in `components/ui/toast.tsx` matches frame `4064:41227`
  (icon, title, body, close button, padding, gap, radius, border and tint) in
  every tone, using tokens. Only the primitive changes; `notify` keeps its API
  and existing toast behaviour (spec 0001 AC-9) and its tests still pass.
- **AC-21**: The MSW `sessions` group answers all five endpoints on both portal
  prefixes from the mock store, through `mockCaller`, with the documented error
  codes. A handler marks a row `current` (and refuses terminate with
  `CANNOT_TERMINATE_OWN_SESSION`) when its session matches the one `mockCaller`
  returns for the request. Fixtures give each stub admin a current session,
  sessions in every ended status, and about 30 sessions per portal so paging
  shows three pages. Each faked backend rule is marked `STUB:`.
- **AC-22**: The OpenAPI snapshot and generated types are refreshed from the dev
  server, and `features/sessions/types.ts` follows it (`SessionSummary` replaces
  `Summary`, the nullable fields the live contract now marks, the `status` and
  `scope` query enums). The `keyof` type tests pass.

## Decision

**Chosen option**: Option 1: A list page and a details page per the Figma, one
shared screen set for both portals, on the live sessions API

Build `/settings/sessions` and `/settings/sessions/[sessionId]` as App Router
pages that render client screens from `features/sessions/`, with server state in
React Query, the timeout form in Formik through `useSessionTimeoutController`,
and the portal chosen only by `adminPath`.

**Implementation skills**: `tanstack-query` (`.claude/skills/tanstack-query/`) ·
`msw` (`.claude/skills/msw/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Design source**: Figma file `HlaydYbHqVVzmZTPkusjmm` (CareConnect Admin Back
Office). `/develop` pulls each frame with `get_design_context` and
`get_screenshot` and maps values to the tokens in `app/globals.css`. The frames
are drawn on the platform portal; the tenant portal uses the same frames.

| Screen            | Frame                                                                  |
| ----------------- | ---------------------------------------------------------------------- |
| List, empty       | `4064:40812`                                                           |
| List, filled      | `4064:40889`                                                           |
| Details (active)  | `4064:41007`                                                           |
| Terminate confirm | `4064:41213` (content only; buttons from the design.md confirm dialog) |
| Toast (app wide)  | `4064:41227`                                                           |

The Filters popover, the search input, the read only and ended timeout cards,
the not found panel and the timeout toast have no frame: build them from the
design.md patterns (`FiltersPopover`, `SectionCard`, `DetailGrid`,
`StatePanel`).

**Conflict rule**: Figma wins on layout, spacing, structure and copy for these
screens. `docs/design.md` keeps type sizes, weights, control sizes, icon sizes,
radius, shadow, page padding, behaviour, accessibility and colour tokens
(decided 2026-12-10, matching spec 0007).

**Data model sketch** (client side only, no persistence; the backend owns the
data; types live in `features/sessions/types.ts`, built from the snapshot):

| Type                  | Key fields                                                                                                                                                                                                                      | Notes                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `SessionUser`         | `userId` (uuid, req), `email` (req), `fullName` (nullable), `avatarUrl` (nullable)                                                                                                                                              | embedded in each row and detail                                |
| `SessionRow`          | `sessionId` (req, e.g. `SES-4DCD3ACF`), `user`, `roleName`, `device`, `ipAddress` (nullable), `startedAt`, `lastActivityAt` (req), `status` (req), `portal`, `organisationName` (req), `tenantSlug` (nullable), `current` (req) | one table row                                                  |
| `SessionDetail`       | the row fields plus `userAgent`, `expiresAt`, `idleTimeoutMinutes`, `idleTimeoutOverridden`, `defaultIdleTimeoutMinutes`, `endedAt`, `endedReason`, `endedBy`                                                                   | `expiresAt` is null once ended; ended fields null while active |
| `SessionSummary`      | `activeSessions`, `uniqueUsers`, `terminatedToday`, `defaultIdleTimeoutMinutes` (all req)                                                                                                                                       | metric cards                                                   |
| `SessionTimeoutInput` | `idleTimeoutMinutes: number \| null`                                                                                                                                                                                            | `null` means platform default                                  |
| `SessionTerminated`   | `message`, `session: SessionDetail`                                                                                                                                                                                             | terminate response                                             |
| `Page<SessionRow>`    | `items`, `page`, `size`, `totalItems`, `totalPages`                                                                                                                                                                             | list response                                                  |

Client only unions: `SESSION_LIST_STATUSES` =
`ALL | ACTIVE | ENDED | LOGGED_OUT | EXPIRED | TERMINATED | REVOKED` (the query
param); the tab to status map lives in one place, `features/sessions/status.ts`,
with the badge label and tone per `SessionStatus` and the label per
`SessionEndedReason`.

**State transitions** (backend owned; the UI only reflects them): `ACTIVE` →
`LOGGED_OUT` (user signs out) · `EXPIRED` (idle timeout or the 12 hour limit) ·
`TERMINATED` (an admin, this screen) · `REVOKED` (password reset or account
disabled). Ended states are final. Only `ACTIVE` sessions accept terminate or a
timeout change.

**API surface** (`<p>` is `sys` or `tenant` from `adminPath`; all need a bearer
token; all may return 401 `UNAUTHORIZED`, `SESSION_EXPIRED`, `SESSION_ENDED`,
handled by spec 0006, and 403 `FORBIDDEN`, `PERMISSION_DENIED`):

| Endpoint                                           | Method | Key inputs                                                                 | Key outputs         | Key errors                                                                          |
| -------------------------------------------------- | ------ | -------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------- |
| `/api/v1/admin/<p>/sessions`                       | GET    | `status` (default sent `ALL`), `search` (opt), `page` (0 based), `size` 10 | `Page<SessionRow>`  | 400 `INVALID_STATUS`                                                                |
| `/api/v1/admin/<p>/sessions/summary`               | GET    | none                                                                       | `SessionSummary`    | 400 `INVALID_SCOPE` (not sent)                                                      |
| `/api/v1/admin/<p>/sessions/{sessionId}`           | GET    | `sessionId` (path)                                                         | `SessionDetail`     | 404 `SESSION_NOT_FOUND`                                                             |
| `/api/v1/admin/<p>/sessions/{sessionId}/terminate` | POST   | `sessionId` (path)                                                         | `SessionTerminated` | 409 `SESSION_NOT_ACTIVE`, `CANNOT_TERMINATE_OWN_SESSION`; 404                       |
| `/api/v1/admin/<p>/sessions/{sessionId}/timeout`   | PATCH  | `{ idleTimeoutMinutes: number \| null }`                                   | `SessionDetail`     | 400 `INVALID_TIMEOUT` (`details.min`, `details.max`); 409 `SESSION_NOT_ACTIVE`; 404 |

Client modules (spec 0006 layout): `features/sessions/api/sessionsApi.ts` (the
five typed calls), `features/sessions/api/sessionsQueries.ts` (`sessionsKeys`:
`all`, `lists`, `list(params)`, `summary`, `detail(id)`, each keyed by portal;
`sessionsQueries.list | summary | detail`;
`sessionsMutations.terminate | timeout`),
`features/sessions/hooks/useSessionTimeoutController.ts`,
`features/sessions/hooks/useTerminateSession.ts`.

**Value sourcing**:

| Action             | Value produced / displayed                  | Source                                                                                                  |
| ------------------ | ------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| any call           | `/sys` or `/tenant`                         | `adminPath` from the portal on the session (spec 0006)                                                  |
| list               | `status` param                              | `endedStatus` filter if set, else the URL tab's value (AC-2, AC-6), in `useSessionListParams`           |
| list               | `search`                                    | URL key `q`, debounced, trimmed, omitted when empty                                                     |
| list               | `page`                                      | URL page through `useTableParams`; page minus 1 on the wire                                             |
| list               | Filters count                               | `endedStatus` set or not (0 or 1); the tab never counts                                                 |
| list               | "Page X of Y"                               | URL page and `totalPages`                                                                               |
| list, details      | "2 mins ago"                                | `lastActivityAt` through `formatActivityTime`, recomputed on each refetch                               |
| list, details      | status badge label and tone                 | `status` through `features/sessions/status.ts`                                                          |
| list, details      | "This device"                               | `current`                                                                                               |
| list               | Device, Role, IP                            | `device`, `roleName`, `ipAddress`; null shows "Not recorded"                                            |
| cards              | three counts                                | `SessionSummary` fields                                                                                 |
| details            | Organization                                | `organisationName`                                                                                      |
| details            | show Terminate                              | `status === "ACTIVE"` and not `current` and `can(ACCESS_MANAGEMENT.write)`                              |
| timeout card       | default minutes on "Platform default"       | `defaultIdleTimeoutMinutes` on the detail                                                               |
| timeout card       | initial `mode` and `minutes`, save baseline | `idleTimeoutOverridden`, `idleTimeoutMinutes`                                                           |
| timeout card       | "Current effective timeout: N"              | `idleTimeoutMinutes` (the value in force, override or default)                                          |
| timeout card       | "Expires <time>"                            | `expiresAt` through `formatTime`, or `formatDateTime` when `isTodayInLagos` is false; omitted when null |
| list, details      | relative time re-render                     | a 30 second clock tick (`useNow` style hook), not only refetches                                        |
| timeout save       | request body                                | form: minutes, or `null` when Platform default is picked                                                |
| timeout validation | 5 and 720                                   | `LIMITS.session.idleTimeoutMinutes`; on 400, `details.min` and `details.max`                            |
| terminate success  | toast copy                                  | the Figma frame text (AC-12), not the response `message`                                                |
| ended card         | Ended at, Reason, Ended by                  | `endedAt`, `endedReason` through the reason label map, `endedBy`                                        |
| refresh            | 30 second interval                          | constant `SESSIONS_REFETCH_MS` in `sessionsQueries.ts`                                                  |

**Key invariants**:

- Only `ACTIVE`, not `current` sessions ever show Terminate; ended sessions
  never show an editable timeout.
- The details cache is always replaced by the server's `SessionDetail` after a
  write; the UI never computes the new state itself.
- After terminate or a timeout change, list and summary queries for the same
  portal are invalidated.
- Query keys carry the portal, so a cache never crosses portals.
- Every write cancels in-flight details queries for that session before it runs,
  so a polled refetch never overwrites a write's result.
- The URL never holds a non Inactive tab together with `endedStatus`.
- The list always sends `status` explicitly (never relies on the backend
  default, which is `ACTIVE`, not the UI default `ALL`).

**Security model**: viewing needs `ACCESS_MANAGEMENT.read`; terminate and
timeout edits need `ACCESS_MANAGEMENT.write`, in `<Can>`. The backend enforces
both and scopes rows to the caller's portal and tenant; the client never filters
by tenant. Session data includes IP addresses and emails (personal data); it is
shown only to holders of the read permission and never logged to the console.
Audit logging of terminate and timeout changes is the backend's job (feature 29
reads it).

**Configuration required**: none new. `NEXT_PUBLIC_API_REAL` gains the
`sessions` group name to switch it to the real backend.

**Critical test scenarios**:

- Happy path: open the list on each portal, switch tabs, search, open a row,
  override the timeout to 60, save, then terminate; the badge turns
  "Terminated", the ended card shows, the toast shows the Figma copy, verifies
  **AC-2**, **AC-5**, **AC-12**, **AC-13**, **AC-14**, **AC-16**.
- Failure case: terminate a session another admin just ended (409
  `SESSION_NOT_ACTIVE`); the info toast shows, the dialog closes, the ended view
  shows, verifies **AC-17**.
- Failure case: a network error on terminate keeps the dialog open with the
  error toast, verifies **AC-17**.
- Own session: your row shows "This device" and its details have no Terminate,
  verifies **AC-4**, **AC-11**.
- Auth/permission: a reader sees the list and details with no Terminate and a
  read only timeout card; an admin without read gets the access denied state,
  verifies **AC-15**, **AC-18**.
- Refresh: with fake timers, the list refetches at 30 seconds while visible and
  not while hidden; details stop polling once ended, verifies **AC-9**.
- Tab and filter: applying "Expired" moves to Inactive and sends `EXPIRED`;
  clicking All clears it; a URL with `tab=all` and the filter lands on Inactive;
  the Filters count is 1, verifies **AC-6**.
- Timeout form: typing in the minutes box never toggles the radio; switching to
  Platform default and back keeps the typed value; Override with the default
  number can be saved, verifies **AC-13**, **AC-14**.
- Toast: a screenshot of each tone compared with frame `4064:41227` at 1440
  wide, and the existing `notify` tests still pass, verifies **AC-20**.

## Build plan

Tracer Bullet: the first task puts one real thread through contract, client,
mock, page and table; each later task thickens one strand end to end.

1. Thin thread: refresh the snapshot (`yarn api:pull`, `yarn api:types`) and
   update `features/sessions/types.ts` and its type tests; add the `sessions`
   group to `API_GROUPS` and `mocks/handlers/sessions.ts` (list and summary
   first) with fixtures; `sessionsApi`, `sessionsQueries`; the list page with
   title, metric cards and the table (All tab, page 1), replacing
   `ComingSoonPage`, satisfies **AC-1**, **AC-3**, **AC-21**, **AC-22**.
2. List controls: `useSessionListParams` (tab and filter sync, `q` search),
   tabs, search, Filters "Ended status", pagination, `status.ts` badge map,
   "This device" badge, satisfies **AC-2**, **AC-4**, **AC-5**, **AC-6**,
   **AC-7**.
3. List states and refresh: skeletons, empty, no results, error and Retry for
   table and cards, the 30 second visible only refetch, the relative time tick,
   satisfies **AC-8**, **AC-9**.
4. Details read path: route `[sessionId]`, details handler, breadcrumb, header,
   top card grid, the ended card, the not found panel, details polling while
   active, satisfies **AC-9**, **AC-10**, **AC-16**, **AC-17** (404).
5. Terminate: terminate handler (with `SESSION_NOT_ACTIVE` and
   `CANNOT_TERMINATE_OWN_SESSION`), `useTerminateSession`, button in `<Can>`,
   confirm dialog, cache update, invalidation, toasts, the 409 path, satisfies
   **AC-11**, **AC-12**, **AC-17**, **AC-18**.
6. Timeout: timeout handler (with `INVALID_TIMEOUT`), a content slot outside the
   label on `RadioCardOption` (with a test), `useSessionTimeoutController`
   (Formik `mode` and `minutes`, Yup on `LIMITS`), `isTodayInLagos` in
   `lib/format.ts` (tested), footer with Expires, "No changes yet" save, the
   read only card for readers, satisfies **AC-13**, **AC-14**, **AC-15**,
   **AC-17**, **AC-18**.
7. Toast fidelity: compare `components/ui/toast.tsx` with frame `4064:41227` and
   fix the primitive, satisfies **AC-20**.
8. Fidelity pass: compare each screen to its frame at 1440 wide and fix gaps
   within the conflict rule, satisfies **AC-19**.

## Consequences

**Positive**:

- Goes straight onto the real backend; the mock group exists only for offline
  work and tests.
- Reuses the table, filters, dialogs, radio cards and page patterns already
  built, so most work is composition.
- One screen set serves both portals.

**Negative / tradeoffs**:

- A 30 second refetch adds steady list and summary calls while the page is open
  (two calls per minute per open tab).
- Search, the Filters content, named ended statuses, "Expires" and the "This
  device" badge are not in the frames; design must be told so the Figma catches
  up.
- The Super Admin sees platform sessions only; seeing every tenant's sessions
  (`scope=ALL`) waits for a design.
- Any toast change in step 7 touches every toast in the app.

**Neutral**:

- The snapshot refresh may change other groups' types too; review that diff as a
  backend change before building on it.
- Scope row 11 "Session safeguards" (your own idle warning, the cap, the "new
  login elsewhere" message) stays a separate feature. Note the backend's real
  limits: the idle default comes from `defaultIdleTimeoutMinutes` and the hard
  cap is 12 hours, not the 4 hours row 11 assumes.

## Follow-up

- [ ] Tell design about the additions in AC-19 and ask for a tenant portal
      frame, a Filters panel frame and the Super Admin "All tenants" view.
- [ ] Reconcile scope row 11's "4 hour cap" with the backend's 12 hour limit
      before designing session safeguards.
- [ ] Ask the backend whether `endedBy` is a display name or an id; today it is
      shown as sent (AC-16).
- [ ] Ask the backend for a `maxLength` on `search`; the UI caps it at 100
      (AC-5).
- [ ] Add a scope row for this feature (done by /architect on confirmation).
