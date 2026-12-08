# Verify: API client & mock layer · spec 0006 · updated 2026-12-07

_Steps derived from spec 0006 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Before you start: copy `.env.example` to `.env.local` (leave `NEXT_PUBLIC_API_REAL` empty), run `yarn dev`, and open the browser devtools Network tab.

## UI / manual

- [x] Visit `/tenants` signed out → the loader shows, then you land on `/sign-in?next=%2Ftenants` → AC-7, AC-17
- [x] `GET /mockServiceWorker.js` → 200, and the page loads the MSW worker (no MSW request logs in the console, it runs quiet) → AC-15, AC-17
- [x] Sign in as `platform@careconnect.test` with `Wrong-Pass-123!` → "Email or password is incorrect. You have 2 attempts left…", the password clears, no refresh call is made → AC-5, AC-19, AC-20
- [x] Sign in as `locked@careconnect.test` with any valid password → the locked message → AC-19, AC-20
- [x] Sign in as `platform@careconnect.test` with a valid password → the code step; enter `000000` → "Code expired…"; enter `111111` → "That code is not correct…" → AC-19, AC-20
- [x] Enter `123456` → you land on `/tenants` as "Stub Platform Owner". Network shows `POST /auth/mfa/verify` then `GET /auth/me` with `Authorization: Bearer mock.…` → AC-1, AC-19, AC-20, AC-21
- [x] After sign in, `sessionStorage["cc.session"]` holds only `refreshToken`, `refreshExpiresAt`, `sessionId`; no access token anywhere in storage, Redux, or the console → AC-4
- [x] Reload `/tenants` → the "Loading CareConnect" loader, then the page again, still signed in; exactly one `POST /auth/refresh` and one `GET /auth/me` → AC-7, AC-21
- [x] Sign in as `kyc@careconnect.test` → the KYC Officer sidebar (spec 0003 role table), so the admin comes from the email in the mock token → AC-19 (Value sourcing: mock `/auth/me`)
- [x] Open the account menu → Sign out → one `POST /auth/logout` (204), plain `/sign-in` with no `next`, `cc.session` gone → AC-8
- [x] Once a screen runs a query (the first is Role Management): sign in, delete `cc.session` in devtools, wait past `MOCK_ACCESS_TTL_SECONDS` (shorten it locally), then open that screen → one "Your session has ended" toast and `/sign-in?next=<path and query>`. Until then the Vitest step below covers it → AC-6 (Value sourcing: session end redirect `next`)
- [x] Set `NEXT_PUBLIC_MOCK_LATENCY_MS=1500`, restart → each mock response in Network takes about 1.5 s → AC-18
- [x] Set `NEXT_PUBLIC_API_REAL=roles` (auth still mocked), restart → the full page "The app is not configured correctly" naming the mixed mode problem → AC-16
- [x] Set `NEXT_PUBLIC_APP_ENV=production` with `NEXT_PUBLIC_API_REAL` empty, restart → the configuration error naming production → AC-16
- [x] Remove `NEXT_PUBLIC_API_BASE_URL`, restart → the configuration error naming the base URL → AC-16
- [x] Set `NEXT_PUBLIC_API_REAL=auth`, restart, sign in with a real admin account → you land in the app through the dev server, with no code change → AC-21 (real half)

## Commands

- [x] `yarn test` → every test passes, with MSW answering on the `msw/node` server (`onUnhandledFrame: "error"`) → AC-22
- [x] `npx tsc --noEmit` → clean; fixtures in `mocks/fixtures/` type check against the wire based domain types → AC-3, AC-18
- [x] `yarn lint` → clean → AC-13
- [x] `yarn build` → succeeds with the mock env (the config check never throws at build time) → AC-16
- [x] `NEXT_PUBLIC_APP_ENV=production NEXT_PUBLIC_API_REAL=all yarn build`, then `grep -rlE "mockServiceWorker|onUnhandledFrame" .next/static | wc -l` → 0 (MSW is not shipped) → AC-17
- [x] In a Vitest test, three `apiClient` calls that each get 401 at once → exactly one `/auth/refresh`, each call retried once with the new bearer token → AC-5 (Value sourcing: bearer token, refresh token)
- [x] In a Vitest test, the refresh fails → every waiting call rejects with `SESSION_ENDED` status 401, one toast, one redirect, the query cache is empty → AC-6
- [x] In a Vitest test, error bodies: `{error, message}` 400 keeps both; a 502 with no JSON → `UNKNOWN` with status 502; a network error → `NETWORK`; a 403 with no message → "You don't have permission to do that."; an aborted call is rethrown as is → AC-2 (Value sourcing: error message)
- [x] In a Vitest test, a query that gets 500 runs twice, one that gets 400 runs once; mutations never retry → AC-12
- [x] In a Vitest test, a failed mutation calls `notify.error(message)`; with `meta: { toast: false }` it does not → AC-11
- [x] In a Vitest test, `QueryErrorState` with a 403 or `PERMISSION_DENIED` shows "You don't have access to this." with no Retry; with a 500 it shows Retry that calls `onRetry` → AC-10
- [x] In a Vitest test, `adminPath("/roles")` is `/api/v1/admin/sys/roles` for a PLATFORM admin, `/api/v1/admin/tenant/roles` for a TENANT admin, and throws when signed out → AC-14 (Value sourcing: portal scoped call)
- [x] In a Vitest test, `rolesMutations.create` adds a role to the mock store and invalidates `["roles"]`; the next list shows it → AC-13, AC-18
- [x] In a Vitest test, `ApiProvider` under Strict Mode with a stored session → one refresh; a network failure → "We couldn't restore your session" with Retry and the refresh token kept; a 401 → the token cleared and the app renders signed out → AC-7 (Value sourcing: restore decision, reload restore)
- [x] In a Vitest test, a verify that returns `trustedDeviceToken` saves it under the lowercased email in `localStorage["cc.trustedDevices"]`; the next `authApi.login` for that email sends it; a 401 login removes it; an expired entry is dropped when read → AC-9 (Value sourcing: login `trustedDeviceToken`, save trusted device)
- [x] `loadConfig` with a plain object: unknown group, mixed mode, bad `APP_ENV`, production without `all`, missing base URL each return a problem; latency defaults to 300 → AC-16 (Value sourcing: real or mock per call, mock delay)
- [x] `grep -rn "fetch(\|axios.create" app features components` → no hits outside `lib/api/client.ts` → AC-1
- [x] `grep -rn "from \"@/mocks" app features components` → no hits (screens never import mocks) → AC-15

## Acceptance-criteria coverage

- AC-1: Network bearer step, `grep` for other clients · AC-2: error body test · AC-3: `tsc` · AC-4: storage check
- AC-5: wrong password (no refresh), three 401s test · AC-6: session end test and manual expiry · AC-7: first visit, reload, `ApiProvider` restore test
- AC-8: sign out · AC-9: trusted device test · AC-10: `QueryErrorState` test · AC-11: mutation toast test · AC-12: retry test
- AC-13: `rolesMutations` test, lint · AC-14: `adminPath` test · AC-15: worker served, mocks import `grep`
- AC-16: config error pages, `loadConfig` test, build · AC-17: loader, production bundle `grep`
- AC-18: latency, roles store test, `tsc` · AC-19: wrong password, locked, codes, KYC role · AC-20: sign in steps
- AC-21: sign in and reload (mock half), real admin sign in (real half) · AC-22: `yarn test`

## Real auth with mocked groups · added 2026-12-08

### UI / manual
- [x] With `NEXT_PUBLIC_API_REAL=auth` (restart `yarn dev`), sign in with a real admin account, open `/roles` → the summary and the role cards load, no 401; DevTools shows the roles responses came from the ServiceWorker → AC-23
- [x] Same setup, browser console → one line `MSW is answering: roles. Real: auth.` and nothing that prints a token → AC-24
- [x] Same setup, create or edit a role → the card's "last modified by" shows your real name and email, not a "Stub …" name → AC-23 (value sourcing: mock audit fields)
- [x] With `NEXT_PUBLIC_API_REAL=` (all mocked), sign in as `platform@careconnect.test`, open `/roles` → it still loads, and "last modified by" after an edit shows "Stub Platform Owner" → AC-23 (value sourcing: mocked auth caller)
- [x] With `NEXT_PUBLIC_API_REAL=auth,roles` → no MSW line names `roles`; the roles calls go to the real server → AC-24, AC-15

### Commands
- [x] `yarn test mocks/caller.test.ts` → both modes pass: real bearer accepted with the admin in the store, 401 with no bearer or no admin, 403 on the other portal, a non mock token rejected while auth is mocked → AC-23
- [x] `yarn test lib/api/config.test.ts providers/ApiProvider.test.tsx` → the message names mocked and real groups, logs once after start, and nothing when the start fails → AC-24

### Acceptance-criteria coverage
- AC-23 covered by the first, third and fourth UI steps and the `mockCaller` tests · AC-24 by the second and fifth UI steps and the config and provider tests
