# 0006. Rationale: API client & mock layer

Back to [index.md](index.md).

## Context

The portal has about 30 screens to build in roughly 8 weeks with one developer, against a backend that is only partly finished. The backend publishes an OpenAPI document with 59 endpoints under `/api/v1/admin/{auth,sys,tenant}`. Most later features (KYC, finance, clinical) have no endpoint yet. Every feature must be buildable and demoable now, then go live the day its endpoint lands, without touching its screens (scope feature 3's done line).

The backend authenticates with bearer JWTs (signed tokens sent in the `Authorization` header), not cookies. Login returns a challenge, MFA verify returns an access token, a refresh token, a session id, an idle timeout, and an optional trusted device token. Refresh takes the refresh token in the request body. The dev server already allows CORS (browser calls from another origin) from `http://localhost:3000`. Today the session lives only in Redux, so a reload signs you out, and the sign in "API" is inline STUB logic in two controller hooks.

Axios and TanStack React Query are already installed, and a `QueryProvider` is wired with `retry: false`. Spec 0005 already turns the wire types into domain types (`Domain`, `Input`, `toAdminUser`) and leaves three jobs to this feature: calling the endpoints, picking the `sys` or `tenant` prefix, and storing tokens. Spec 0003's guard, `<Can>`, and nav read the signed in admin from Redux and must keep working.

The data is health related (patients, carers, clinical records), so token handling and logging matter. If nothing is decided, each feature invents its own calls, error handling, and fake data. Switching to the real backend then means touching every screen, and the late phases (6 and 7), where the schedule risk sits, pay for it.

## Options considered

### Option 1: axios interceptors, React Query `queryOptions`, MSW per endpoint group

One axios instance handles tokens, refresh, and errors. Each feature writes typed calls plus `queryOptions` factories. MSW intercepts requests at the network level in the browser (service worker) and in Vitest (`msw/node`). An env list decides which groups reach the real server.

**Pros**:
- The production path (axios, interceptors, refresh, React Query) runs in mock mode too, so mocks test the real code.
- One set of handlers serves demos and tests.
- Flipping a group is configuration only, and screens never know.

**Cons**:
- A new dev dependency and a committed worker script.
- The browser must start the worker before the first query, which adds a startup gate.
- Handlers are hand written and can drift from the backend's behavior.

### Option 2: fake service functions behind a switch

Each feature's api file has a real and a fake implementation, chosen by config at import time.

**Pros**:
- No new dependency and no service worker. Very easy to read.

**Cons**:
- In mock mode the interceptors (bearer, 401 refresh, error mapping) never run, so the riskiest code is untested until the real backend lands.
- Tests need a separate mocking approach, so demos and tests diverge.

### Option 3: generate the client, hooks, and mocks with orval

orval reads the OpenAPI document and generates axios calls, React Query hooks, and MSW handlers.

**Pros**:
- Almost no hand written plumbing, and it regenerates when the snapshot changes.

**Cons**:
- The generated hooks return raw wire types, which bypasses spec 0005's `Domain` layer, the reason that spec exists.
- The generated mocks are random data, not the named scenarios (locked account, expired code) demos and tests need.
- It covers only endpoints in the snapshot, while most features (KYC, finance) have none yet.

### Option 4: a Next.js BFF (backend for frontend) with httpOnly cookies

Route handlers proxy every call. The tokens sit in httpOnly cookies that JavaScript cannot read. Mocks would live behind the proxy.

**Pros**:
- The strongest token protection against XSS.

**Cons**:
- A proxy layer for 59 endpoints, plus cookie, CSRF (cross site request forgery), and refresh handling on the server, for one developer on a 9 week deadline.
- Every request makes an extra hop, and debugging spans two runtimes.

## Rationale

Option 1 is the only one where mock mode exercises the same code the real backend will. That matters most here because the riskiest parts of this layer are the token refresh, the session end, and the error mapping. Option 2 leaves exactly those untested until a real endpoint arrives, which for most features is weeks away. MSW also gives demos and Vitest one set of handlers, which a single developer cannot afford to keep in two places.

Hand written `queryOptions` beat orval (Option 3) because spec 0005 already decided the app speaks domain types, not wire types, and because most groups have no contract to generate from yet. Per group switching fits the scope's "flip each feature by configuration" line. The rule that `auth` must be real before any other group is real avoids the one mixed mode that cannot work (mock tokens sent to the real server).

Option 4's cookie BFF is the stronger security posture, and the spec says so plainly in Consequences. The engineer chose memory plus `sessionStorage` because the backend issues tokens in the response body, and the proxy cost does not fit one developer and the January deadline. The damage window is still limited: the access token is never persisted, and the refresh token dies with the tab. If a later security review requires it, the swap is contained, because tokens only pass through `lib/api/session.ts` and the two axios instances.

Smaller calls made in the conversation: refresh once on 401 with a shared single refresh, because a timer alone drifts when a tab sleeps. An inline access denied state for 403 instead of a redirect, because a stale UI permission should not throw the admin off a working page. One error class, because React Query expects a rejected promise. Toasts for mutations only, because background refetch failures would spam the screen. Retries only for network and 5xx failures, because a 4xx will not fix itself. Invalidating the feature's root key instead of optimistic updates, because approvals and money should show what the server confirmed. Hand written fixtures, because demos need named scenarios. A store that resets on reload, so every session starts clean. Each tab gets its own session, which avoids refresh token races while rotation is unconfirmed.

### Update 2026-12-08: real auth with mocked groups

The original rule blocked one mixed mode (a real group while `auth` is mocked) but missed its mirror. With `NEXT_PUBLIC_API_REAL=auth`, sign in returns a real JWT, and the `roles` mock only accepted `mock.` tokens, so every mocked call failed with 401. The only setups that worked were "nothing real" and "everything real", which defeated the per group switch. Found by `/debug` while verifying spec 0007.

Options weighed: block real `auth` while any group is mocked in `loadConfig` (honest, but `NEXT_PUBLIC_API_REAL` collapses to empty or `all`); warn only (explains the 401, fixes nothing); or let mocks accept real tokens. The engineer chose the last, because it keeps the switch working as backend endpoints land one at a time.

Smaller calls: the caller's identity comes from the admin already in Redux, not from decoding the JWT, because the contract does not document its claims and the real `/auth/me` already gave the real name and portal (runner up: decode the payload). The token check is presence only, because expiry belongs to the real server and the real `auth` group already refreshes (runner up: check `exp`). The wrong portal still gets 403, so an `adminPath` bug still shows. One shared `mockCaller` keeps the mode switch out of every future group handler. One console line at worker start names the mocked groups, so a mock answer is never mistaken for the server again. Spec 0007's self lockout (AC-17) is accepted as an all mock mode check, rather than overlaying mock roles on the real admin, which would mix two sources of truth.

