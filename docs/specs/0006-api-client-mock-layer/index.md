# 0006. One axios client with React Query, mocked by MSW per endpoint group

**Date**: 2026-12-07 (updated 2026-12-08: real auth with mocked groups, AC-23 and AC-24)
**Status**: Accepted

## Summary

This spec sets the one way the portal talks to the backend. A single axios client (the HTTP library) adds the sign in token, refreshes it when it expires, and turns every failure into one error type. React Query (the cache for server data) sits on top, with one layout for every feature's calls. While the backend is unfinished, MSW (Mock Service Worker, a library that answers network requests in the browser and in tests) answers the same calls. One setting flips each endpoint group between mock and real, so screens never change when an endpoint lands. The first thread proven through every layer is sign in, then `GET /auth/me`.

## Requirements

**User stories**:
- As the developer, I want one HTTP client that handles the base URL, tokens, and error shapes so that no feature writes its own.
- As the developer, I want each endpoint group to switch between mock and real by configuration so that a feature built on mocks goes live the day its endpoint lands, with no screen change.
- As the developer, I want the same mocks in the browser and in Vitest so that demos and tests agree.
- As an admin, I want my session to survive a page reload and an expired access token so that I do not lose my work.
- As an admin, I want a clear access denied state when the server refuses me so that I know why the data is missing.

**Acceptance criteria** (the contract):

*Client and errors*
- **AC-1**: One axios instance, `apiClient` in `lib/api/client.ts`, is the only way the app calls the backend. Its base URL is `NEXT_PUBLIC_API_BASE_URL`, which holds the origin plus the context path only (no `/api/v1/admin`). Every call path starts with `/api/v1/admin`, and `apiUrl(path)` (base URL plus path, with exactly one slash between) is the one helper that builds full URLs, used by MSW handlers. The client uses a 30 second timeout and JSON. It adds `Authorization: Bearer <access token>` whenever a session exists, except on calls sent with the request flag `skipAuth: true`. `authApi` sets that flag on every public call (login, MFA verify, MFA resend, refresh, password forgot, reset and validate, invite validate and accept). No URL matching decides it.
- **AC-2**: Every failed call rejects with an `ApiClientError` (`status`, `code`, `message`, `details`). An HTTP error with an `ApiError` body uses its `error` and `message`. An error with no readable body gets code `UNKNOWN` and keeps its status. No response gives `NETWORK`, a timeout gives `TIMEOUT`. The body's `message` always wins. The copy in *Messages* below is used only when the body has no message. A cancelled request (`axios.isCancel`) is rethrown unchanged, so React Query ignores it.
- **AC-3**: React Query's error type is registered as `ApiClientError`, and its mutation `meta` type as `{ toast?: false }`, so `error.code` and `meta.toast` type check without casts.

*Session and tokens*
- **AC-4**: `lib/api/session.ts` holds the access token and its expiry in memory only, and the refresh token in `sessionStorage` under `cc.session`. Tokens are never put in Redux, React Query, a log, or an error message.
- **AC-5**: Only a 401 on a call that sent a bearer token starts a refresh. A 401 on a `skipAuth` call (such as a wrong password) is a normal error, and a 401 on `/auth/logout` is ignored. The client calls `/auth/refresh` once, through `refreshClient`. Calls that fail together wait for that same refresh. On success it stores the new tokens and retries each original call once, setting the new `Authorization` header on the retry explicitly. A retried call that gets 401 again is not refreshed again. There is no early refresh on a timer.
- **AC-6**: When the refresh fails, or there is no refresh token, the session ends: the tokens are cleared, the React Query cache is cleared, `logout` is dispatched, `notify.info("Your session has ended. Please sign in again.")` shows, and the app goes to `/sign-in?next=<current path and query>` (no `next` when already on `/sign-in`). The failed call and every call waiting on that refresh reject with `ApiClientError` code `SESSION_ENDED`, status 401. This happens once, however many calls failed together.
- **AC-7**: On a page load with a stored refresh token that is not past its `refreshExpiresAt`, a centered full page loader (`role="status"`, label "Loading CareConnect") shows while the app refreshes, fetches `/auth/me`, runs `toAdminUser`, and dispatches `login`. `AdminGuard` decides only after that. If the refresh or `/auth/me` returns 401, the stored session is cleared and the app goes to `/sign-in?next=<path>` with no toast. A `NETWORK`, `TIMEOUT`, or 5xx failure keeps the refresh token and shows `ErrorState` with a retry button in place of the loader. With no stored session, or one past its expiry, the guard behaves as it does today.
- **AC-8**: Signing out calls `POST /auth/logout` (any failure is ignored), then clears the tokens and the query cache, then dispatches `logout`, then calls `router.replace("/sign-in")`. That last pair keeps spec 0003 AC-14's order: dispatch first, then navigate, because the guard does not navigate on sign out.
- **AC-9**: When a verify response's `Tokens` carries `trustedDeviceToken`, the controller saves it in `localStorage` under `cc.trustedDevices`, keyed by the lowercased email from the credentials step, with `Tokens.trustedDeviceExpiresAt` as its expiry. Expired entries are dropped when read. `authApi.login` sends the stored token for that email, and removes it if that login fails with 401. Feature 5 adds the remember device choice that asks the backend for one.

*React Query conventions*
- **AC-10**: `QueryErrorState({ error, onRetry })` is the one component a screen renders in place of a failed query's data, passing the query's `error` and `refetch`. When `error.code` is `PERMISSION_DENIED` or `error.status` is 403, it shows `AccessDeniedState` ("You don't have access to this.") with no retry. Otherwise it shows the existing `ErrorState` with a retry button that calls `onRetry`. The page stays where it is.
- **AC-11**: A global `MutationCache.onError` shows `notify.error(error.message)` for every failed mutation, except when the mutation sets `meta: { toast: false }` or `error.code` is `SESSION_ENDED`. A 403 with no body message shows "You don't have permission to do that."
- **AC-12**: `QueryProvider` defaults: `staleTime` 60 seconds, `refetchOnWindowFocus` on, React Query's default `gcTime` and retry delay (exponential, starting at 1 second), queries retried once only on `NETWORK`, `TIMEOUT`, or status 500 and up (never on 4xx), and mutations never retried. A 401 never reaches this rule, because the client's refresh (AC-5) handles it first.
- **AC-13**: Every feature follows one layout. `features/<area>/api/<area>Api.ts` holds typed calls that take an `AbortSignal` and return domain types (spec 0005). `features/<area>/api/<area>Queries.ts` holds a key factory rooted at `[<area>]`, `queryOptions`, and mutation options. A mutation's `onSuccess` invalidates its area's root key. `auth` is the first area built this way.
- **AC-14**: `adminPath(path)` builds `/api/v1/admin/sys<path>` when the signed in admin's portal is `PLATFORM`, and `/api/v1/admin/tenant<path>` when it is `TENANT` (spec 0005 `Portal`). It reads the portal from the store when the call runs, and throws if no one is signed in. `auth` calls do not use it, because their paths are the same for both portals.

*Mock layer*
- **AC-15**: `lib/api/groups.ts` lists each endpoint group with the path prefixes it owns. Build step 1 adds `auth` (`/api/v1/admin/auth`), and build step 3 adds `roles` (`/api/v1/admin/sys/roles` and `/api/v1/admin/tenant/roles`). Every later feature adds its own group, with both portal prefixes where the backend has both. Each group has its MSW handlers in `mocks/handlers/<group>.ts`, with URLs built by `apiUrl`. `NEXT_PUBLIC_API_REAL` is a comma list of real groups, or `all`. Unset or empty means nothing is real. `mocks/browser.ts` and `mocks/node.ts` register only the handlers of groups that are not real. The browser worker starts with `onUnhandledRequest: "bypass"`, so every other request goes to the network.
- **AC-16**: The configuration is checked by a pure function, `loadConfig(env)`, which `ApiProvider` calls once on mount. When the result is invalid, `ApiProvider` renders a full page configuration error naming the problem in place of the app. It never throws during `next build`. Invalid means: the base URL is missing; a group name is unknown; a group other than `auth` is real while `auth` is mocked; `NEXT_PUBLIC_APP_ENV` is not `development`, `staging`, or `production`; or `NEXT_PUBLIC_APP_ENV` is `production` and `NEXT_PUBLIC_API_REAL` is not `all`. Unset `NEXT_PUBLIC_APP_ENV` means `development`. Real `auth` with any other group mocked is valid, and works through AC-23.
- **AC-17**: When any group is mocked, the browser loads MSW with a dynamic import and starts the worker before any query runs (a `MockGate` shows the same full page loader until it is ready). When every group is real, MSW is never loaded.
- **AC-18**: Mock handlers read and write an in memory store seeded from typed fixtures, so a change made in mock mode shows on screen until the page reloads. Fixtures are typed against the wire `Schema<...>` types, so `tsc` catches drift from the snapshot. `NEXT_PUBLIC_MOCK_LATENCY_MS` (default 300) delays every mock response.
- **AC-19**: The mock auth handlers hold the sign in STUB rules and nothing else does. Their triggers and codes are defined by spec 0002 AC-19 (updated 2026-12-07 to the real backend codes). A mock token is `mock.<base64url of JSON { kind: "access" | "refresh", email, iat }>`, not a real JWT. Access tokens last `MOCK_ACCESS_TTL_SECONDS` (900), refresh tokens last 1 day, and mock `Tokens` carry `idleTimeoutMinutes: 30`. `/auth/me` returns `stubMe(email)` (any email; spec 0005 maps unknown ones to a Tenant Admin) for a valid access token, and 401 `UNAUTHORIZED` for an expired or bad one. Refresh issues a new token pair for a valid refresh token, or returns 401. Logout returns 204.
- **AC-20**: The sign in controllers call `authApi.login` and `authApi.verify`. Their STUB rules are gone (the local attempt counter stays, marked `// STUB:` until feature 5 reads the server's count). The existing locked, wrong credentials, expired code, and wrong code messages still show, chosen by `error.code`. After verify, the controller stores the tokens, fetches `authQueries.me()`, runs `toAdminUser`, and dispatches `login`.
- **AC-21**: With `auth` mocked, signing in as `platform@careconnect.test` with any code other than `000000` or `111111` lands on `/tenants` through the MSW `/auth/me`, and a reload keeps you signed in. With `NEXT_PUBLIC_API_REAL=auth`, the same screens call the dev server and a real admin account signs in, with no code change.
- **AC-22**: Vitest sets a test base URL, leaves `NEXT_PUBLIC_API_REAL` unset, and uses 0 ms mock latency. It starts an `msw/node` server with every group's handlers (`onUnhandledRequest: "error"`). After each test it resets the handlers, calls `resetMockStore()`, clears the session, and clears `sessionStorage` and `localStorage`. It closes the server after all tests. A test forces a failure with `server.use(...)`, and config tests call `loadConfig` with a plain object, not the real environment.
- **AC-23**: A mocked group answers a signed in admin whether `auth` is mocked or real. `mocks/caller.ts` exports `mockCaller(request, portal, config = apiConfig, getState = store.getState)`, the one place a mock handler learns who is calling (the `getState` default mirrors `adminPath`, so unit tests pass their own state). It returns a `Caller` (exported type: `email`, `fullName`, `portal`; `fullName` falls back to `email` when empty) or an error response. Each handler keeps its own prefix to portal mapping and passes only `portal`. When `auth` is mocked, it needs a valid mock access token (AC-19), and the caller is `stubMe(email)`. When `auth` is real, any bearer token that is not empty passes, a leftover `mock.` token included (accepted): it is not decoded, and expiry stays the real server's job. The caller is then the signed in admin from `selectUser(store.getState())`. No bearer, a bad mock token while `auth` is mocked, or no admin in the store gives 401 (a normal error here: with real `auth` the client's refresh runs and the retry gets the same 401, which is accepted, since only guarded pages call mocked groups) `UNAUTHORIZED` ("Your session is not valid. Please sign in again."). A caller whose portal does not match the prefix (`sys` for `PLATFORM`, `tenant` for `TENANT`) gives 403 `PERMISSION_DENIED`, in both modes. Every group handler calls `mockCaller` instead of its own token check, and audit fields such as `lastModifiedBy` use the caller's name and email.
- **AC-24**: After `worker.start` resolves, `startMockWorker` logs one `console.info` line naming the mocked groups (`API_GROUP_NAMES` minus `realGroups`) and the real ones as comma lists, for example `MSW is answering: roles. Real: auth.` or `MSW is answering: auth, roles. Real: none.` When every group is real the worker never starts, so nothing is logged. A retry after a failed start may log again; that is accepted. It never logs a token, a header, or a body. The Vitest server logs nothing. Its test spies on `console.info` with `mocks/browser` stubbed.

## Decision

**Chosen option**: Option 1: axios client with interceptors, React Query `queryOptions` per feature, MSW mocks switched per endpoint group.

One axios instance owns tokens, refresh, and error shape. React Query owns caching. MSW answers the groups that are not yet real, in the browser and in Vitest, from the same handlers.

**Implementation skills**: `tanstack-query` (`tanstack-skills/tanstack-skills`, `.agents/skills/tanstack-query/`) · `msw` (`pproenca/dot-skills`, `.agents/skills/msw/`)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (client side only; there is no database in this feature):

| Record | Where it lives | Fields | Rules |
|---|---|---|---|
| Session | memory (`lib/api/session.ts`) plus `sessionStorage` `cc.session` | `accessToken` (memory, required), `accessExpiresAt` (memory, epoch ms, from `expiresInSeconds`), `refreshToken` (sessionStorage, required), `refreshExpiresAt` (sessionStorage, ISO), `sessionId` (sessionStorage) | One per tab. The access token is never persisted. Cleared together. |
| TrustedDevice | `localStorage` `cc.trustedDevices` | map of lowercased `email` to `{ token, expiresAt }` | Expired entries are dropped when read. At most one per email. |
| MockStore | memory, `mocks/store.ts` | one collection per group, seeded from `mocks/fixtures/<group>.ts` | Reset on reload and after each test. Never exists in production. |
| ApiClientError | thrown value | `status: number \| null`, `code: string`, `message: string`, `details?: Record<string, unknown>` | `code` is the backend `error`, or one of `NETWORK`, `TIMEOUT`, `UNKNOWN`, `SESSION_ENDED`. |

**State transitions** (session, per tab):
`none` → `restoring` (page load with a refresh token) → `active` | `none`
`none` → `active` (verify succeeds)
`active` → `refreshing` (a 401) → `active` (refresh ok) | `ended` (refresh fails)
`active` → `none` (sign out)
`ended` → `none` (after the redirect to sign in)

**API surface** (paths under `/api/v1/admin`; the other groups are typed in spec 0005 and gain their api files with their features):

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/auth/login` | POST | `email` (req), `password` (req), `portal` (opt), `trustedDeviceToken` (opt) | `AuthResult` (`status`, `challenge`, `session`) | public | 401 `INVALID_CREDENTIALS`, 403 `ACCOUNT_LOCKED`, 429 |
| `/auth/mfa/verify` | POST | `challengeId` (req), `code` (req) | `AuthResult` with `session: Tokens` | public | 400 `INVALID_CODE`, 400 `CODE_EXPIRED`, 429 |
| `/auth/mfa/resend` | POST | `challengeId` (req) | `Challenge` | public | 429 (wired here, used by feature 5) |
| `/auth/refresh` | POST | `refreshToken` (req) | `Tokens` | public | 401 (ends the session) |
| `/auth/me` | GET | none | `Me` (to `AdminUser` via `toAdminUser`) | bearer | 401 `UNAUTHORIZED` |
| `/auth/logout` | POST | none | 204 | bearer | 401 (ignored) |

Client modules (the surface features use):

| Module | Exports |
|---|---|
| `lib/api/config.ts` | `loadConfig(env)` (pure, returns the config or a list of problems), `apiConfig` (`baseUrl`, `realGroups`, `mockLatencyMs`, `appEnv`) |
| `lib/api/groups.ts` | `API_GROUPS` (name to path prefixes), `ApiGroup`, `isGroupMocked(group)` |
| `lib/api/url.ts` | `apiUrl(path)` |
| `lib/api/client.ts` | `apiClient`, `refreshClient` (bare instance for the refresh call, so it never meets the 401 interceptor); the `skipAuth` request flag |
| `lib/api/errors.ts` | `ApiClientError`, `toApiClientError(unknown)`, `isAccessDenied(error)`, `MESSAGES` |
| `lib/api/session.ts` | `getAccessToken`, `getRefreshToken`, `setSession(tokens)`, `clearSession`, `hasStoredSession` (false when past `refreshExpiresAt`), `sessionGeneration` |
| `lib/api/sessionEnd.ts` | `endSession({ reason })`, run once per ending; it needs the router, the query client, and the store, which `ApiProvider` registers on mount |
| `lib/api/trustedDevices.ts` | `getTrustedDevice(email)`, `saveTrustedDevice(email, token, expiresAt)`, `forgetTrustedDevice(email)` |
| `lib/api/adminPath.ts` | `adminPath(path)` |
| `lib/api/react-query.d.ts` | the `Register` declaration (`defaultError: ApiClientError`, `mutationMeta: { toast?: false }`) |
| `features/auth/api/authApi.ts` | `login`, `verify`, `resend`, `refresh`, `logout`, `me` |
| `features/auth/api/authQueries.ts` | `authKeys`, `authQueries.me()` |
| `providers/ApiProvider.tsx` | `MockGate` then session restore then children, behind `FullPageLoader` |
| `components/patterns/states` | adds `AccessDeniedState`, `QueryErrorState` |
| `mocks/caller.ts` | `mockCaller(request, portal, config?)`: the caller or a 401/403 response, for mock and real `auth` alike (AC-23) |
| `mocks/browser.ts`, `mocks/node.ts`, `mocks/handlers/*`, `mocks/fixtures/*`, `mocks/store.ts` | the MSW worker, server, handlers by group, fixtures, store |

**Messages** (the fallback copy, kept in `lib/api/errors.ts`):
- `NETWORK` and `TIMEOUT`: "We couldn't reach the server. Check your connection and try again."
- `UNKNOWN` and any 5xx with no message: "Something went wrong. Please try again."
- 403 on a mutation: "You don't have permission to do that."
- Session ended: "Your session has ended. Please sign in again."

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Any call | base URL | `NEXT_PUBLIC_API_BASE_URL` through `apiConfig` |
| Authenticated call | bearer token | `getAccessToken()`, set from `Tokens.accessToken` at verify or refresh |
| Refresh | refresh token | `sessionStorage` `cc.session`, set from `Tokens.refreshToken` |
| Session end redirect | `next` | `window.location.pathname + window.location.search` when the session ends |
| Portal scoped call | `sys` or `tenant` | `selectPortal(store.getState())` when the call runs (spec 0005 `Portal`) |
| Error toast or state | message | `ApiError.message` from the body, else `MESSAGES` by code |
| Sign in error copy | which message | `ApiClientError.code` mapped to the existing constants in the controllers |
| Mock `/auth/me` | which admin | email encoded in the mock access token by the mock verify handler, then `stubMe(email)` (spec 0005 AC-13) |
| Mock token expiry | 401 after expiry | issue time encoded in the mock token, compared with `MOCK_ACCESS_TTL_SECONDS` (900) in `mocks/config.ts` |
| Mock challenge | `challengeId` | the mock login handler, encoding the email |
| Any mocked group call | caller identity and portal | `auth` mocked: the email in the mock access token, then `stubMe(email)`. `auth` real: `selectUser(store.getState())`, the admin the real `/auth/me` put in Redux (AC-23) |
| Mock audit fields | `lastModifiedBy` name and email | the caller from `mockCaller` |
| Real or mock per call | group | `API_GROUPS` path prefixes, with `NEXT_PUBLIC_API_REAL` |
| Mock delay | latency | `NEXT_PUBLIC_MOCK_LATENCY_MS`, default 300 |
| Login | `trustedDeviceToken` | `getTrustedDevice(LoginInput.email)` |
| Save trusted device | email key and expiry | the email the sign in screen already holds from the credentials step, and `Tokens.trustedDeviceExpiresAt` |
| Restore decision | whether a stored session is usable | `refreshExpiresAt` in `sessionStorage`, compared with now |
| Reload restore | `AdminUser` | `GET /auth/me` through `toAdminUser` (spec 0005) |

**Key invariants**:
- Only `apiClient` and `refreshClient` call the backend. No `fetch` and no second axios instance in feature code.
- At most one refresh runs at a time per tab. A call is retried at most once after a refresh. The shared refresh promise is cleared when it settles (`finally`) and by `clearSession`.
- `sessionGeneration` goes up on every `setSession` and `clearSession`. A refresh that finishes after its generation changed (the session ended or a new one began) discards its tokens, so a late refresh never brings back a session that already ended.
- The MSW worker start and the reload restore each run through one module level promise, so React Strict Mode's double effects in dev never start the worker twice or spend a refresh token twice. The restore starts only after the worker is ready.
- The `import("@/mocks/browser")` call sits behind a check on the inlined `process.env.NEXT_PUBLIC_APP_ENV` and `process.env.NEXT_PUBLIC_API_REAL` literals, so a production build drops MSW from its bundle. App code never imports `mocks/node`.
- `sessionStorage` and `localStorage` are read only inside effects or event handlers, never during render, so the server render and the first browser render match.
- A session ends at most once per failure burst: one toast, one redirect.
- Tokens live only in `lib/api/session.ts` and `sessionStorage`. The trusted device token lives only in `localStorage`. Neither is logged, put in Redux, or put in an error.
- MSW never loads when `NEXT_PUBLIC_APP_ENV` is `production`.
- A non `auth` group is never real while `auth` is mocked.
- A mocked group works with real `auth`. Its handlers never check a token or a portal themselves; `mockCaller` does, and it is the only `mocks/` code that imports `@/redux/store`.
- Only guarded pages under `app/(admin)/` call a mocked group, so the admin is already in Redux: sign in dispatches `login` before it navigates, and reload restore dispatches it before rendering children.
- Every API call happens in the browser. Server components never call the backend, because tokens exist only in the browser.
- Screens never import from `mocks/`, and never check whether a group is mocked.
- Every mock handler line that fakes backend rules carries `// STUB:`. Every error code the backend has not confirmed carries `// ASSUMED:`.

**Security model**:
- The backend is the real gate. It checks the bearer token and permissions on every call. This layer only carries the token and reports the answer.
- XSS (a script injected into the page) is the main risk to the tokens. Keeping the access token in memory and the refresh token in `sessionStorage` (cleared when the tab closes) limits the damage window. It does not remove the risk. The app's existing rule of no raw HTML rendering stays the main defense.
- The trusted device token only skips the emailed code for one email until it expires. It never grants a session by itself.
- This portal handles health data (CareConnect patients and carers). Audit logging of API mutations is the backend's job (the audit log store, FRD section 2.2). This layer adds none and must not log request or response bodies.
- Mocks hold only fixture data, never real personal data.
- With real `auth`, a mock handler receives a real access token. `mockCaller` only checks that one is present; it never decodes, stores, or logs it. Mocks never load in production (AC-16 requires `all` there, and `startMockWorker` returns early), so this trust never reaches a deployed build.

**Configuration required**:
- `NEXT_PUBLIC_API_BASE_URL`: the backend origin and context path, for example the dev server `https://srv592791.hstgr.cloud/careconnect/dev/connect-admin-service`. Required. Not a secret.
- `NEXT_PUBLIC_API_REAL`: the comma list of real groups, or `all`. Optional. Unset means all mocked.
- `NEXT_PUBLIC_APP_ENV`: `development`, `staging`, or `production`. Defaults to `development`. `production` forbids mocks.
- `NEXT_PUBLIC_MOCK_LATENCY_MS`: mock response delay in ms. Optional, default 300.
- Add a committed `.env.example` that lists all four with safe values. All four are inlined at build time (the `NEXT_PUBLIC_` rule), so changing one needs a rebuild or a dev server restart.
- `public/mockServiceWorker.js` is generated by `npx msw init public --save` and committed.

**Critical test scenarios**:
- Happy path: with `auth` mocked, sign in as `platform@careconnect.test`, land on `/tenants`, reload, and stay signed in. Verifies **AC-1**, **AC-7**, **AC-17**, **AC-19**, **AC-20**, **AC-21**.
- Failure case: three queries get 401 at once. Exactly one refresh call runs and all three retry once. Then the refresh is forced to fail: one toast, one redirect to `/sign-in?next=...`, empty cache. Verifies **AC-5**, **AC-6**.
- Failure case: a network error on a query retries once, then shows `ErrorState`. A 400 never retries. A failed mutation toasts, and one with `meta: { toast: false }` does not. Verifies **AC-2**, **AC-11**, **AC-12**.
- Auth/permission: a query answered 403 `PERMISSION_DENIED` shows `AccessDeniedState` and the page stays. A mutation answered 403 shows "You don't have permission to do that." Verifies **AC-10**, **AC-11**.
- Config: `loadConfig` with `NEXT_PUBLIC_API_REAL=roles` while `auth` is mocked, and with `NEXT_PUBLIC_APP_ENV=production` without `all`, each returns its problem, and `ApiProvider` shows the configuration error page. Verifies **AC-16**.
- Mixed mode: `mockCaller` with a config where `auth` is real accepts a non mock bearer and returns the admin in the store, returns 401 with no bearer or no admin, and 403 on the other portal's prefix. With `auth` mocked, a non mock bearer gets 401. In the browser with `NEXT_PUBLIC_API_REAL=auth`, a real admin opens `/roles`, the list and summary load from the mocks with no 401, and the console names `roles` as mocked. Verifies **AC-23**, **AC-24**.
- Restore: a network failure during reload restore shows a retry and keeps the refresh token. A 401 clears it and goes to sign in. Under Strict Mode only one refresh call is made. Verifies **AC-7**.

## Build plan

Tracer Bullet: the first slice runs one real thread (sign in, then `/auth/me`) through config, client, session, React Query, MSW, Redux, and the screen. Each later slice thickens one strand end to end.

1. **Thin thread: sign in through the mock.** Add `msw` as a dev dependency, run `npx msw init public --save`, and commit the worker. Add `.env.example`, `lib/api/config.ts`, and `lib/api/groups.ts` (group `auth` only, plus validation). Add `ApiClientError` with the normalizer, `apiUrl`, `apiClient` with the bearer interceptor and `skipAuth`, `lib/api/session.ts`, and the `Register` declaration. Add `authApi` (`login`, `verify`, `me`) and `authQueries.me()`. Add `mocks/` with the auth fixtures, store, and handlers for login, verify, and me. Add `ApiProvider` with `MockGate` and `FullPageLoader` to the root layout, inside `QueryProvider`. Switch both sign in controllers to `authApi` (the STUB rules move into the handlers), and update their tests. Add the `msw/node` server to `vitest.setup.ts`. Proves: signed in as `platform@careconnect.test`, you land on `/tenants` through axios, MSW, React Query, and `toAdminUser`. Satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-13**, **AC-15**, **AC-17**, **AC-19**, **AC-20**, **AC-22**.
2. **Session lifecycle.** Add `refreshClient`, the shared single refresh with one retry, `endSession` (registered by `ApiProvider` with the router, query client, and store), reload restore behind the loader, and sign out with `authApi.logout` folded into `useSignOut`. Add mock handlers for refresh and logout, and mock token expiry. Proves: reload keeps you signed in, an expired mock token refreshes silently, and a failed refresh ends the session once. Satisfies **AC-5**, **AC-6**, **AC-7**, **AC-8**, **AC-21** (the mock half).
3. **Errors on screen and query conventions.** Set the `QueryProvider` defaults and the `MutationCache` toast with the `meta` opt out. Add `AccessDeniedState`, `QueryErrorState`, `adminPath`, and the `MESSAGES` copy. Add the `roles` group to `API_GROUPS` with a fixture backed list handler (both portal prefixes), plus a test only `rolesQueries.list()` and one mutation, to prove the store, invalidation, and `adminPath` on a portal scoped list. `admins`, `sessions`, and `tenants` get their groups with their own features. Satisfies **AC-10**, **AC-11**, **AC-12**, **AC-13**, **AC-14**, **AC-18**.
4. **Real switch and hardening.** Add the trusted device store and wire it into `authApi.login`, plus `authApi.resend`. Finish the startup validation (unknown group, mixed mode, production), the latency setting, and its tests. Flip `NEXT_PUBLIC_API_REAL=auth` and sign in against the dev server with a real admin account. Satisfies **AC-9**, **AC-16**, **AC-18**, **AC-21** (the real half).
5. **Real auth with mocked groups.** Add `mocks/caller.ts` with `mockCaller` and its unit tests (plain config objects, a store with and without an admin, both portals). Move the `roles` handlers onto it: drop their `authorize`, and take `lastModifiedBy` from the caller instead of `stubMe`. Add the start log line in `startMockWorker`. Proves: with `NEXT_PUBLIC_API_REAL=auth`, a real admin opens `/roles` and sees the mock list, with no 401. Satisfies **AC-23**, **AC-24**.

## Consequences

**Positive**:
- Each feature writes only its api file, its queries file, its fixtures, and its handlers. Tokens, refresh, errors, and toasts come for free.
- Switching a feature to the real backend is one env change. Screens and tests do not change.
- Demos and tests run on the same handlers, so a demo bug reproduces in a test.
- The sign in STUB rules leave the controllers, so the real sign in path runs from day one.

**Negative / tradeoffs**:
- Tokens readable by JavaScript (memory and `sessionStorage`) are weaker against XSS than httpOnly cookies behind a proxy. This is accepted to avoid proxying 59 endpoints. Revisit if a security review asks for it.
- Each tab has its own session. A link opened in a new tab asks you to sign in again (the trusted device skips the code). Admins who work in many tabs will notice.
- A duplicated tab (the browser's "Duplicate" command) copies `sessionStorage`, so two tabs share one refresh token. If the backend rotates refresh tokens, the second tab to refresh gets a 401 and signs in again. That is accepted, not prevented.
- Service workers run only on `https` origins and on `localhost`, so mock mode on a plain `http` staging host will not start. A hard reload (Shift) skips the worker for that one load.
- Mock fixtures and handlers are hand written and must be kept in step with the backend. `tsc` catches shape drift, not behavior drift.
- With real `auth`, a mocked group trusts any bearer and the admin in the store. It never checks expiry or permissions the way the real server will, so mistakes there show only once the group goes real.
- Spec 0007 AC-17 (editing your own role changes your own access) shows only in all mock mode. With real `auth`, your permissions come from the real `/auth/me`, and the mock roles store cannot change them.
- `NEXT_PUBLIC_` variables are fixed at build time. A deployed build cannot be flipped without a rebuild.
- One more dev dependency (`msw`) and a committed worker file to refresh when `msw` is upgraded.

**Neutral**:
- `QueryProvider` gains a `MutationCache`. `providers/ApiProvider.tsx` and `FullPageLoader` are new.
- The sign in controller tests move from inline stubs to MSW handlers.
- Error codes `INVALID_CREDENTIALS`, `ACCOUNT_LOCKED`, and `CODE_EXPIRED` are assumed (`// ASSUMED:`) until seen on the real server. `KNOWN_ERROR_CODES` (spec 0005) grows as they are confirmed.
- The idle timeout (`idleTimeoutMinutes`) is carried in `Tokens` but enforced by feature 11 (session safeguards), not here.

## Follow-up

- [ ] Get a dev server admin account (and learn how its MFA code arrives: `devCode` in the response) before build step 4.
- [ ] Ask backend: the error codes for a locked account, wrong credentials, and an expired code. Does refresh rotate the refresh token? Is a reused refresh token rejected? If it rotates, keep the "each tab its own session" rule. Cross tab sharing would then need a lock.
- [ ] Ask backend: is `/auth/logout` meant to revoke the refresh token on the server? The client clears it either way.
- [ ] Feature 5 (sign in with TOTP): build the challenge, resend, and remember device UI on `authApi`, and replace the local attempt counter with the server's count. Designed in the spec 0002 update of 2026-12-07; not built yet.
- [ ] Feature 17 (realtime) should send its connection token through `lib/api/session.ts`, not a second store.
- [ ] Feature 20 (exports) will need a longer timeout than 30 seconds for its download calls. Set it per request, not globally.
- [ ] `Page.page` starting at 0 or 1 (spec 0005 follow-up) must be settled before the first paginated mock in build step 3.
- [ ] `/sync`: add the installed `tanstack-query` and `msw` skills to root `AGENTS.md` `## Agent skills`. Both are project wide (every feature uses the client and mocks). Record the declined MCP servers (TanStack MCP, msw-mcp) on its `Declined:` line.
- [ ] `/sync`: add to root `AGENTS.md` `## Rules` that every mock handler gets its caller from `mockCaller` (AC-23), never its own token check.
- [ ] Spec 0007 verify: check AC-17 (self lockout) in all mock mode (`NEXT_PUBLIC_API_REAL` empty), not with real `auth`.
- [ ] `/sync`: add the api file layout (AC-13), the `// ASSUMED:` rule for mock error codes, and the "no API calls from server components" rule to root `AGENTS.md` `## Rules`.
