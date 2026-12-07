# 0002. Admin sign in with an emailed code, on the real API

**Date**: 2026-11-30 (updated 2026-12-07 to the real backend; updated 2026-12-07 again to link the two sign in pages)
**Status**: In Progress

## Summary

Admins sign in with email and password, then type a 6 digit code the server emails to them, then land in the portal. The first version of this spec assumed an authenticator app (TOTP) and fixed test values; the real backend works differently, so this update matches it: an emailed code that can be resent, a server lockout of 5 failed tries for 15 minutes, an optional "Remember for 30 days", and separate sign in pages for organisation admins (`/sign-in`) and platform admins (`/platform/sign-in`). Until the backend sends email, the code arrives in the response as `devCode`, which the app prints to the browser console in development only. The screens and controllers stay; their copy, error mapping, and a resend control change. Each sign in page now links to the other with a short question under the button ("Platform admin?", "Organisation admin?"), so an admin on the wrong page can switch. The link keeps where you were heading (`next`), but never your email.

## Requirements

**User stories**:
- As an organisation admin, I want to sign in at `/sign-in` with my email, password and the code sent to my email so that only I can reach my organisation's portal.
- As a platform admin (Super Admin), I want my own sign in page at `/platform/sign-in` so that I reach the platform console, not an organisation's.
- As an admin who opened the wrong sign in page, I want a link to the other one so that I can switch without knowing its address, and still land where I was heading.
- As an admin who mistypes, I want a clear message that says what went wrong, and when I am locked out, for how long, so that I know what to do next.
- As an admin whose code did not arrive or has expired, I want to ask for a new one without starting over so that I can finish signing in.
- As an admin on my own computer, I want to be remembered for 30 days so that I am not asked for a code every time.
- As the developer, I want to see the emailed code in the console on dev so that I can sign in before the backend sends real email.

**Acceptance criteria** (the contract):

*Routes and the credentials step*
- **AC-1**: Two public routes render the same `SignInScreen`, following the Figma frames (updated 2026-12-07; Figma copy wins over the earlier wording): `/sign-in` with `portal="TENANT"` in the split auth layout (photo left, form right, Figma `4052:16994`), and `/platform/sign-in` with `portal="PLATFORM"` in the centred `card` layout with the large logo (Figma `4052:17393`, tab title "Platform sign in"). Each shows `BrandLogo`, the `h1` "Welcome back", the intro line "Welcome back! Please enter your details." on both routes, an Email address field, a Password field (with the show and hide toggle), an unchecked "Remember for 30 days" checkbox, and a full width "Sign in" button. There is no "Forgot password" link, no organisation picker, and no SMS, phone, or authenticator app wording anywhere in the flow. Each route links to the other through the portal switch (AC-1a).
- **AC-1a** (portal switch): On the credentials step only (not the code step, which keeps "Back to log in"), below the "Sign in" button, a centred line shows a muted lead in followed by a link. Markup: one `<p className="text-muted-foreground text-center text-sm">` rendered by `SignInScreen` as the next sibling of `CredentialsForm` in its existing `gap-8` column (not inside `<Form>`), holding the lead in text and a Next `<Link className={cn(buttonVariants({ variant: "link" }), "underline")}>` (a real `<a>`, so Tab, Enter, cmd click and middle click work; `Button` itself cannot render as a link; the underline follows the `docs/design.md` rule for links inside running text). The link's text is its whole accessible name. On `/sign-in` it reads "Platform admin?" then the link "Sign in to the platform console", pointing at `signInPathFor("PLATFORM")`. On `/platform/sign-in` it reads "Organisation admin?" then the link "Sign in to your organisation", pointing at `signInPathFor("TENANT")`. The link reads `useSearchParams().get("next")` as is (the first value if repeated). When that value is a non empty string, the link adds it as `?next=` encoded exactly once with `URLSearchParams` (never encoded again); otherwise the link has no query. The client does not check `next` when building the link; after sign in, `resolvePostSignInPath` sends a `next` the admin's portal or permissions do not allow to home (AC-15, AC-16). Nothing else carries across: no email, password, "Remember for 30 days" choice, or alert. The other route opens on a fresh, empty credentials step. Following the link is a normal navigation (a push, so Back returns) with Next's default prefetch. The app moves no focus on arrival; the other page mounts fresh. The link is never disabled and carries no busy state while a login is running; that login's answer then changes nothing on screen (AC-15a). The switch never shows while signed in (`SignInScreen` renders nothing then).
- **AC-2**: Email is trimmed and checked on submit and on blur: empty shows "Enter your email address"; an invalid address (Yup `.email()`) shows "Enter a valid email address"; more than 254 characters shows "Email address must be 254 characters or fewer". (Unchanged.)
- **AC-3**: Password is checked on submit and on blur (not trimmed). `required` first, then one `.test`, so one message at a time: empty shows "Enter your password"; a password that misses any FRD rule shows "Password must be at least 12 characters and include an uppercase letter, a lowercase letter, a number and a special character." A special character is any character that is not a letter or a digit (`/[^A-Za-z0-9]/`). (Unchanged.)
- **AC-4**: A valid submit calls `authApi.login` with `{ email (trimmed), password, portal, rememberDevice }` (plus the stored trusted device token, which `authApi.login` already adds). On `MFA_REQUIRED` the card swaps to the code step in place: the URL stays as it was (no email or other personal data in it), the `h1` and intro swap (one `h1` at a time), and focus moves to the first code slot.
- **AC-5**: 401 `INVALID_CREDENTIALS` shows the danger alert "Email or password is incorrect." with no attempt count. The email is kept, the password is cleared without validating (`setFieldValue("password", "", false)`, `setFieldTouched("password", false, false)`), and focus moves to Password. The local attempt counter and every `STUB:` line in `useSignInController` are gone; the server alone decides lockout.
- **AC-6**: 429 `TOO_MANY_ATTEMPTS` on login shows the danger alert "Too many failed sign in attempts. Your account is locked for 15 minutes. Please try again later." (The same code on verify means something else, see AC-12: each controller maps codes for its own endpoint.) The values are kept and focus does not move. A later submit still calls the server.
- **AC-7**: Other login errors show a danger alert, keep the values, and leave focus where it is: 403 `ACCOUNT_DISABLED` shows "Your account has been disabled. Contact your administrator."; 403 `ORGANISATION_SUSPENDED` shows "Your organisation's access has been suspended. Contact CareConnect support."; 409 `ORGANISATION_REQUIRED` shows "Your email belongs to more than one organisation. Contact your administrator to sign in." Any other failure (400 `BAD_REQUEST` or `INVALID_PORTAL`, 5xx, `NETWORK`, `TIMEOUT`) shows `ApiClientError.message` (the server's message, else the spec 0006 fallback copy).
- **AC-8**: When login answers `AUTHENTICATED` with a `session` (a valid trusted device token was sent), sign in finishes through `useCompleteSignIn` with no code step. When "Remember for 30 days" was checked and verify returns `trustedDeviceToken`, it is saved per spec 0006 AC-9, so the next sign in for that email on this browser skips the code.

*Code step*
- **AC-9**: The code step (Figma `4052:17044`, `4052:17094`) is a plain white page (no photo, no card) showing a mail icon tile, the `h1` "Check your email", the line "Code sent to <maskedEmail>" (no expiry line; the server's `CODE_EXPIRED` is what ends a code; when `maskedEmail` is empty, "your email" is used here and in every other place it appears), a 6 slot `OtpField` labelled "OTP code" (digits only, one paste fills every slot), a full width "Verify email" button, the resend line (AC-13), and a "Back to log in" text button. Empty or tabbing away from empty shows "Enter the 6 digit code"; fewer than 6 digits shows "Enter all 6 digits".
- **AC-10**: Typing or pasting the 6th digit submits at once with all 6 digits; "Verify email" and Enter also submit. A second submit while one is running is ignored on every path, including the auto submit. A verify is also ignored while a resend is running. On `AUTHENTICATED` the button stays in its loading state until the redirect, never enabled again.
- **AC-11**: 400 `INVALID_CODE` shows the danger alert "That code is not correct. You have <N> attempts left." where N is `details.attemptsRemaining` ("1 attempt" when N is 1). When `attemptsRemaining` is missing it shows "That code is not correct. Check your email and try again." 400 `CODE_EXPIRED` shows "This code has expired. Request a new code below." In both cases the code clears with no error under it (`setFieldValue("code", "", false)`, `setFieldTouched("code", false, false)`) and focus returns to the first slot once the submit settles. The alert stays until the next submit or a successful resend; typing does not clear it.
- **AC-12**: These end the challenge and return to the credentials step with the email kept, the password empty (cleared without validating, as in AC-5), "Remember for 30 days" kept as it was (`SignInScreen` owns `email` and `rememberDevice` and passes them back as the credentials form's initial values), focus on Password, and a danger alert on the credentials step: verify 400 `CHALLENGE_INVALID` and resend 400 `CHALLENGE_INVALID` show "This sign in attempt is no longer valid. Please sign in again."; verify 429 `TOO_MANY_ATTEMPTS` shows "Too many incorrect codes. Please sign in again."; resend 429 `RESEND_LIMIT` shows "You have requested too many codes. Please sign in again."; verify 401 `ACCOUNT_UNAVAILABLE` shows "Your account is no longer available. Contact your administrator." "Back to log in" returns the same way with no alert. A mouse press on "Back to log in" or "Click to resend" does not take focus from the code field, so its blur validation cannot shift the button and lose the click.
- **AC-13**: Below the form, the resend line reads "Didn't receive the email?" followed by either the text "Resend in m:ss", counting down from the challenge's `resendAvailableInSeconds`, or, once it reaches 0, a "Click to resend" link button. When `resendsRemaining` is 0 the whole line is hidden. The countdown is not announced every second (no live region on it). The countdown is computed from a deadline (`Date.now() + seconds * 1000`), not by counting ticks, so a background tab stays right; its timer is cleared on unmount and on any step change. Pressing "Click to resend" calls `authApi.resend({ challengeId })`; while it runs the button shows a loading state, and a second press, or a press while a verify is running, is ignored (neither control is shown as disabled). On success the returned `Challenge` replaces the current one, the code and any alert clear, an info alert reads "We sent a new code to <maskedEmail>.", the countdown restarts, and focus moves to the first slot. 429 `RESEND_TOO_SOON` restarts the countdown from `details.retryAfterSeconds` (60 when missing; when it is 0, "Click to resend" shows at once) with no alert. `RESEND_LIMIT` and `CHALLENGE_INVALID` follow AC-12; any other failure shows `ApiClientError.message` in the danger alert and stays on the step.
- **AC-14**: When a challenge from login or resend carries a non empty `devCode`, `apiConfig.appEnv` is not `production`, and the build's `NODE_ENV` is not `production` (so a production build missing `NEXT_PUBLIC_APP_ENV`, which defaults to `development`, still logs nothing), the app calls `console.info("[dev] Sign in code for <maskedEmail>: <devCode>")` once per challenge (with the "your email" fallback). The code never appears on screen, in Redux, in the URL, or in any alert. The console statement is marked `// STUB:` (on each of its lines) so it is removed when the backend sends real email.
- **AC-15**: A correct code (`AUTHENTICATED` with `session`) finishes through `useCompleteSignIn` (stores tokens, saves any trusted device token, fetches `/auth/me`, dispatches `login`; if `/auth/me` fails it clears the stored session, keeps the trusted device token, and the error shows in the alert, so a reload cannot sign in behind that error), and `SignInScreen` replaces the URL with `resolvePostSignInPath(next, permissions, portal)`, so Back does not return to the code step. A `next` the admin's portal or permissions do not allow falls back to home (existing behaviour).
- **AC-15a**: A response that arrives after its step or challenge is no longer current is ignored: a login answer after the admin has left the credentials step, and a verify or resend answer whose `challengeId` is not the current challenge (the admin pressed "Back to log in", or a resend replaced the challenge). Ignored means no step change, no alert, and no sign in.

*Redirects follow the portal*
- **AC-16**: `signInPathFor(portal)` in `features/permissions/routes.ts` returns `/platform/sign-in` for `PLATFORM` and `/sign-in` for `TENANT`. `signInPathForRoute(pathname)` returns `/platform/sign-in` when the matching `ROUTE_PERMISSIONS` entry's `portals` is only `PLATFORM` (today `/tenants`, `/billing`, `/monitoring`), else `/sign-in`. `AdminGuard` sends a signed out visit to `signInPathForRoute(pathname)?next=<path and query>`. Sign out reads the admin's portal before dispatching `logout` and replaces to `signInPathFor(portal)` (spec 0003 AC-14 order kept: dispatch, then navigate). Session end (spec 0006 AC-6) reads the portal before it dispatches `logout`, through a new `getPortal` dependency that `ApiProvider` registers beside `replace`, `queryClient` and `dispatch`; with no portal it uses `signInPathForRoute` of the current path, and it adds no `next` when already on either sign in route. Its "session has ended" toast stays (spec 0006). `signInPathForRoute` matches by path prefix, so `/tenants/abc` counts as `/tenants`. `resolvePostSignInPath` rejects `/sign-in`, `/platform/sign-in`, and any path under either as a `next`. A signed in admin who visits either sign in route, whichever portal it belongs to, is sent to their own `resolvePostSignInPath` with no sign out.

*Shared pieces and code shape*
- **AC-17**: Form state, schemas and submit logic stay in `useSignInController` and `useVerifyTotpController` (each returning `{ formik, isLoading, serverError }`), plus a resend hook `useResendCode`. Components only render. Every call goes through `authApi`. No toast is shown by the sign in screens or their controllers (the spec 0006 session ended toast is outside this flow): field problems go to the field, everything else to the `Alert` (rendered with `key={formik.submitCount}` or the resend count so a repeat message is announced again). The only `STUB:` markers left in `features/auth/` are on the AC-14 console statement; the stub `/auth/me` fixture lives in `mocks/fixtures/stubMe.ts`.
- **AC-18**: The whole flow on both routes works by keyboard alone, each page has exactly one `h1`, field errors are focused and announced by `Form`, and server errors are announced through the alert's live role. `yarn lint` (including the contrast check) passes.
- **AC-19**: The mock `auth` handlers answer with the real codes and shapes, so mock mode shows every state above: password `Wrong-Pass-123!` gives 401 `INVALID_CREDENTIALS`; `locked@careconnect.test` gives 429 `TOO_MANY_ATTEMPTS`; `disabled@careconnect.test` gives 403 `ACCOUNT_DISABLED`; `suspended@careconnect.test` gives 403 `ORGANISATION_SUSPENDED`; `multi@careconnect.test` gives 409 `ORGANISATION_REQUIRED` with `details.organisations`; a login carrying a valid mock trusted device token for that email gives `AUTHENTICATED`; any other login gives `MFA_REQUIRED` with a challenge that remembers `rememberDevice` and whose `devCode` is `"123456"`, `codeExpiresInSeconds` 600, `resendAvailableInSeconds` 60, `resendsRemaining` 5. Verify: `000000` gives `CODE_EXPIRED`; `111111` gives `INVALID_CODE` with `details.attemptsRemaining` 4; `222222` gives `CHALLENGE_INVALID`; `333333` gives 429 `TOO_MANY_ATTEMPTS`; any other code gives `AUTHENTICATED`, with a `trustedDeviceToken` when the login asked to remember the device. Resend returns a new challenge with `resendsRemaining` one lower and gives 429 `RESEND_LIMIT` once it would go below 0 (the count rides in the mock challenge id; every other mock number is a fixed value, not state). Every such line is marked `// STUB:`; `// ASSUMED:` markers come off the codes the contract confirms.

## Decision

**Chosen option**: Option 4: Adapt the sign in flow in place to the backend contract.

Keep the screen, the two controllers and `authApi`; change the copy to an emailed code, map the real error codes, add resend, remember device and the platform route, and drop every local stub rule, so the server alone decides lockout and code validity.

**Implementation skills**: `tanstack-query` (`tanstack-skills/tanstack-skills`, `.agents/skills/tanstack-query/`) · `msw` (`pproenca/dot-skills`, `.agents/skills/msw/`)

## Rationale

Context, options and reasoning: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (client side only, no persistence beyond spec 0006's session and trusted device stores):

| Shape | Fields | Where it lives |
|---|---|---|
| `Challenge` (existing, spec 0005) | `challengeId`, `maskedEmail`, `codeExpiresInSeconds`, `resendAvailableInSeconds`, `resendsRemaining`, `devCode?` | `SignInScreen` state; replaced on each resend |
| `SignInValues` | `email: string`, `password: string`, `rememberDevice: boolean` | `useSignInController` (Formik) |
| `TotpValues` | `code: string` | `useVerifyTotpController` (Formik) |
| Screen state | `step: "credentials" \| "code"`, `email`, `rememberDevice`, `challenge: Challenge \| null`, `returnAlert: string \| null` (the AC-12 message shown on the credentials step) | `useState` in `SignInScreen` |
| Resend state | `availableAt: number` (epoch ms deadline), `secondsLeft` (derived), `isResending`, `resendCount` | `useResendCode`; a one second interval rerenders, cleared on unmount |
| In flight guard | which call is running (`verify` or `resend`) and the current `challengeId` | a ref shared by `useVerifyTotpController` and `useResendCode`, owned by `TotpForm` |
| `AUTH_STATUSES` (change) | `MFA_REQUIRED`, `AUTHENTICATED` (drop `ORGANISATION_REQUIRED`, which is a 409 error code, not a status) | `features/auth/types.ts` |
| `KNOWN_ERROR_CODES` (change) | add `INVALID_CREDENTIALS`, `TOO_MANY_ATTEMPTS`, `ACCOUNT_DISABLED`, `ORGANISATION_SUSPENDED`, `ORGANISATION_REQUIRED`, `CODE_EXPIRED`, `CHALLENGE_INVALID`, `ACCOUNT_UNAVAILABLE`, `RESEND_TOO_SOON`, `RESEND_LIMIT`; drop `ACCOUNT_LOCKED`; no `ASSUMED:` on any of them | `lib/api/types.ts` |

The password is never put in Redux, the URL, or any state outside the credentials form. The code and `devCode` never leave the code step (except the AC-14 dev console line).

**State transitions** (the sign in screen, per route):

```
credentials --MFA_REQUIRED--------------------> code
credentials --AUTHENTICATED (trusted device)--> signed in
credentials --401 / 429 / 403 / 409 / other---> credentials (alert, AC-5 to AC-7)
code --INVALID_CODE / CODE_EXPIRED------------> code (alert, code cleared)
code --resend ok------------------------------> code (new challenge, info alert)
code --RESEND_TOO_SOON------------------------> code (countdown restarted)
code --CHALLENGE_INVALID / 429 / ACCOUNT_UNAVAILABLE / RESEND_LIMIT --> credentials (alert, AC-12)
code --"Back to log in"------------------------> credentials (no alert)
code --AUTHENTICATED--------------------------> signed in, replace(next or home)
signed in --sign out or session end-----------> signInPathFor(portal)
any --page refresh----------------------------> credentials (spec 0006 restore may sign you straight back in)
```

**API surface** (all under `/api/v1/admin/auth`, already in `authApi`; confirmed on the dev server 2026-12-07):

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/login` | POST | `email` (req), `password` (req), `portal` (`TENANT` or `PLATFORM`), `rememberDevice`, `trustedDeviceToken` | `AuthResult` (`MFA_REQUIRED` + `challenge`, or `AUTHENTICATED` + `session`) | public | 401 `INVALID_CREDENTIALS` · 429 `TOO_MANY_ATTEMPTS` (5 fails, 15 minutes) · 403 `ACCOUNT_DISABLED`, `ORGANISATION_SUSPENDED` · 409 `ORGANISATION_REQUIRED` · 400 `BAD_REQUEST`, `INVALID_PORTAL` |
| `/mfa/verify` | POST | `challengeId` (req), `code` (req) | `AuthResult` with `session: Tokens` | public | 400 `INVALID_CODE` (`details.attemptsRemaining`), `CODE_EXPIRED` (after 10 minutes), `CHALLENGE_INVALID` · 401 `ACCOUNT_UNAVAILABLE` · 429 `TOO_MANY_ATTEMPTS` (5 wrong codes) |
| `/mfa/resend` | POST | `challengeId` (req) | `Challenge` (old code stops working) | public | 400 `CHALLENGE_INVALID` · 429 `RESEND_TOO_SOON` (`details.retryAfterSeconds`), `RESEND_LIMIT` (5 resends) |
| `/logout`, `/me`, `/refresh` | | | | | unchanged, spec 0006 |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Credentials submit | `portal` sent | the route: `/sign-in` page passes `TENANT`, `/platform/sign-in` passes `PLATFORM` to `SignInScreen` |
| Credentials submit | `email`, `password`, `rememberDevice` | form inputs (`SignInValues`) |
| Credentials submit | `trustedDeviceToken` | `getTrustedDevice(email)` inside `authApi.login` (spec 0006 AC-9) |
| Credentials submit | which alert | `ApiClientError.code` mapped to the AC-5 to AC-7 constants; else `ApiClientError.message` |
| Code step | masked email in the intro and resend alert | `challenge.maskedEmail` (current challenge) |
| Code submit | which alert | `ApiClientError.code`; `attemptsRemaining` from `error.details.attemptsRemaining` |
| Code step | resend countdown start | `challenge.resendAvailableInSeconds` on arrival or after resend; `error.details.retryAfterSeconds` after `RESEND_TOO_SOON`, else 60 |
| Code step | whether resend shows | `challenge.resendsRemaining > 0` |
| Code step | dev console code | `challenge.devCode`, gated by `apiConfig.appEnv !== "production"` |
| Return to credentials | the AC-12 alert | the error code that ended the challenge, held as `returnAlert` in `SignInScreen` |
| Code submit | signed in `AdminUser` | `GET /auth/me` through `toAdminUser` (spec 0006 AC-20) |
| Code submit | landing route | `resolvePostSignInPath(next, permissions, portal)` (spec 0004) |
| Credentials step | portal switch target and copy | the route's `portal` prop: the other portal through `signInPathFor`, copy fixed per portal (AC-1a) |
| Credentials step | `next` on the portal switch link | the current URL's `next` search param (the same `useSearchParams` read `SignInScreen` already does), passed through unchanged |
| Signed out visit | which sign in route | `signInPathForRoute(pathname)` from `ROUTE_PERMISSIONS[].portals` |
| Sign out | which sign in route | `selectPortal` read before `logout` is dispatched, through `signInPathFor` |
| Session end | which sign in route | `getPortal()` (registered by `ApiProvider`, reads `selectPortal`) before `logout`; else `signInPathForRoute(window.location.pathname)` |
| Verify success | trusted device to save | `session.trustedDeviceToken` and `trustedDeviceExpiresAt` in the verify response, saved under `SignInScreen`'s `email` (the server issues it only when the login sent `rememberDevice: true`) |
| Any response | whether it still applies | the current `step` and `challenge.challengeId` in `SignInScreen` compared with the ones the call was sent for |

**Key invariants**:
- The server alone decides lockout, code validity, code expiry, and resend limits. The client keeps no attempt counter and never blocks a submit on its own count.
- No personal data (email, code, password) and no `devCode` ever appears in the URL; `devCode` never appears on screen and is never logged in production.
- No SMS, phone, or authenticator app wording exists anywhere in the flow.
- Every sign in call goes through `authApi`; screens never import from `mocks/`.
- A controller never shows a toast; field problems go to the field, everything else to the `Alert`.
- Both sign in routes are public and never protected by `AdminGuard`; both, and any path under them, are excluded as a `next` target. `/platform` is not a `ROUTE_PERMISSIONS` section.
- The portal switch carries only `next`. The email and every other typed value stay on the page they were typed on.
- The reset on switching depends on `/sign-in` and `/platform/sign-in` staying two separate `page.tsx` files, so navigating between them mounts a new `SignInScreen`. Merging them into one dynamic route would carry typed values and the current challenge across.
- A response for a step or challenge that is no longer current never changes the screen.
- At most one of verify and resend runs at a time.
- Each controller maps error codes for its own endpoint only; the same code can carry different copy on login and verify.

**Security model**:
- Both routes are public. The backend is the gate: it checks the password, the emailed code, the 5 try lockout, the 10 minute code life, the resend limits, and the portal. A TENANT admin who signs in on `/platform/sign-in` gets the server's answer (expected `INVALID_CREDENTIALS`); the client adds no check of its own.
- The portal switch tells every organisation admin that `/platform/sign-in` exists. That address was never a secret: the server checks the portal on every login, so the link adds no access. Passing `next` through adds no open redirect (a redirect to an outside site), because `resolvePostSignInPath` already accepts only internal paths the admin may open.
- `devCode` is a dev server aid. The client gate (`appEnv !== "production"`) is a second line; the first is that the production backend must never send it (Follow-up).
- The trusted device token only skips the emailed code for one email until it expires (spec 0006). "Remember for 30 days" is off by default; admins on shared computers should leave it off.
- Compliance: admins reach health data. Login audit logging, the Super Admin alert on lockout, and session rules are the backend's job (FRD F-AD-01, FRD section 2.2); this feature adds none and logs no request or response bodies.

**Configuration required**: none new. Uses `NEXT_PUBLIC_API_REAL` and `NEXT_PUBLIC_APP_ENV` from spec 0006.

**Critical test scenarios**:
- Happy path, organisation: `/sign-in`, valid credentials, code from the console, lands home with `portal: "TENANT"` sent, verifies **AC-1**, **AC-4**, **AC-9**, **AC-14**, **AC-15**
- Happy path, platform: `/platform/sign-in` sends `portal: "PLATFORM"` and lands on the platform home; sign out returns to `/platform/sign-in`, verifies **AC-1**, **AC-16**
- Failure case: wrong password shows the plain message with no count; `locked@careconnect.test` shows the 15 minute lock, verifies **AC-5**, **AC-6**
- Failure case: `111111` shows "4 attempts left"; `222222` returns to the credentials step with the "no longer valid" alert, email kept, verifies **AC-11**, **AC-12**
- Resend: countdown shows, "Click to resend" appears at 0, a resend swaps the challenge and shows the info alert; `RESEND_TOO_SOON` restarts the countdown; `RESEND_LIMIT` returns to credentials, verifies **AC-13**, **AC-12**
- Remember device: check it, sign in, sign out, sign in again with the same email: no code step, verifies **AC-8**
- Portal switch: on `/sign-in?next=%2Fsettings`, "Sign in to the platform console" goes to `/platform/sign-in?next=%2Fsettings` with an empty form, and a platform sign in lands on `/settings`; from `/sign-in?next=%2Fkyc` a platform sign in lands home (`/kyc` is organisation only); on `/platform/sign-in` with no `next`, "Sign in to your organisation" goes to plain `/sign-in`; the code step shows no switch, verifies **AC-1a**
- Auth/permission: a signed out visit to `/tenants` goes to `/platform/sign-in?next=%2Ftenants`; to `/kyc` goes to `/sign-in?next=%2Fkyc`, verifies **AC-16**
- Production gate: with `appEnv` `production` a challenge with `devCode` logs nothing, verifies **AC-14**

## Build plan

The build approach is Tracer Bullet. The thin thread through every layer already exists (spec 0006 put the controllers on `authApi`), so this update first moves the contract and mocks to the real codes, then proves one real thread on the new platform route, then thickens each strand.

**Files this update changes** (and no others):
- `lib/api/types.ts` (`KNOWN_ERROR_CODES`), `features/auth/types.ts` (`AUTH_STATUSES`)
- `mocks/handlers/auth.ts`, `mocks/fixtures/auth.ts`
- `features/auth/components/SignInScreen.tsx`, `CredentialsForm.tsx`, `TotpForm.tsx`, new `PortalSwitch.tsx` (AC-1a)
- `features/auth/hooks/useSignInController.ts`, `useVerifyTotpController.ts`, `useSignOut.ts`, new `useResendCode.ts`
- `features/permissions/routes.ts` (`signInPathFor`, `signInPathForRoute`, `resolvePostSignInPath`), `features/permissions/components/AdminGuard.tsx`, `lib/api/sessionEnd.ts` (adds `getPortal` to its deps), `providers/ApiProvider.tsx` (registers `getPortal`)
- `app/sign-in/page.tsx` (passes `portal="TENANT"`), new `app/platform/sign-in/page.tsx` (`metadata` title "Platform sign in", passes `portal="PLATFORM"`)
- the tests beside each of these, and `docs/design.md`'s sign in example if it still names an authenticator app

**Tasks**:
1. [x] Contract and mocks: update `KNOWN_ERROR_CODES` and `AUTH_STATUSES`; rewrite the mock `auth` handlers and fixtures to the AC-19 triggers (including `devCode`, the challenge numbers, and resend); update the handler tests, satisfies **AC-19**
2. [x] Thin thread on the platform route: `SignInScreen` takes `portal`; add `app/platform/sign-in/page.tsx`; the credentials controller sends `portal` and `rememberDevice`; add the checkbox; add `signInPathFor` and `signInPathForRoute`, and use them in `AdminGuard`, `useSignOut`, `sessionEnd` (with `getPortal` registered by `ApiProvider`, read before `logout`), and `resolvePostSignInPath`; test nested paths such as `/tenants/abc` and a signed in visit to the other portal's route, satisfies **AC-1**, **AC-4**, **AC-8**, **AC-16**
3. [x] Credentials errors: delete the attempt counter and its `STUB:` lines; map `INVALID_CREDENTIALS`, `TOO_MANY_ATTEMPTS`, `ACCOUNT_DISABLED`, `ORGANISATION_SUSPENDED`, `ORGANISATION_REQUIRED`, and the fallback, satisfies **AC-5**, **AC-6**, **AC-7**, **AC-17**
4. [x] Code step copy and errors: "Check your email" with the masked email and expiry, the mail icon, the "Verification code" label; `INVALID_CODE` with attempts left and `CODE_EXPIRED`; the return to credentials with `returnAlert` for `CHALLENGE_INVALID`, `TOO_MANY_ATTEMPTS`, and `ACCOUNT_UNAVAILABLE`, satisfies **AC-9**, **AC-10**, **AC-11**, **AC-12**, **AC-15**
5. [x] Stale and concurrent calls: the shared in flight guard (verify and resend never overlap) and dropping any answer whose step or `challengeId` is no longer current, with a test for each, satisfies **AC-10**, **AC-13**, **AC-15a**
6. [x] Resend and dev code: `useResendCode` with the deadline based countdown (cleared on unmount), loading guard, challenge swap, info alert, `RESEND_TOO_SOON`, and `RESEND_LIMIT`; the `devCode` console line on login and resend, satisfies **AC-12**, **AC-13**, **AC-14**
7. [x] Keyboard and announcement pass on both routes (one `h1`, alert keys, focus after resend and after returning to credentials), no SMS or authenticator wording, `yarn lint`, `yarn test`, `npx tsc --noEmit`; then sign in against the dev server with `NEXT_PUBLIC_API_REAL=auth` using the console code, satisfies **AC-17**, **AC-18**, **AC-14**
8. [x] Portal switch: add `PortalSwitch` (takes the route's `portal` and the current `next`) and render it under the credentials form in `SignInScreen`, never on the code step; build the href from `signInPathFor` of the other portal plus the encoded `next`; test both routes, with and without `next`, that no email carries across, and that the code step shows no switch; keyboard check, satisfies **AC-1**, **AC-1a**, **AC-18**

## Consequences

**Positive**:
- Sign in runs on the real backend with every state the server can produce, and mock mode mirrors it, so tests and demos match the dev server.
- The server owns lockout and code rules, so the client cannot drift from them; about 15 `STUB:` lines go away.
- Platform and organisation admins each have a clear entry point, and every redirect lands them on their own.
- An admin on the wrong sign in page can switch with one click and still land where they were heading, because `next` comes along.

**Negative / tradeoffs**:
- The flow no longer matches the FRD as written (TOTP, lockout after 3, Super Admin notified on lock). Product must accept the backend's behaviour or ask the backend to change (Follow-up).
- Wrong passwords no longer say how many tries are left, because the login error does not carry it. Admins get less warning before the 15 minute lock.
- A tenant admin who belongs to several organisations cannot sign in at all until a picker is designed.
- Every organisation admin can see that a platform console exists. Accepted (2026-12-07): the server is the gate, and a stuck Super Admin costs more than the address being visible.
- A Super Admin who signs in on `/sign-in` anyway still gets "Email or password is incorrect."; the switch line is the only hint, and the error itself does not point to it.
- `next` survives a switch only when the other portal may open it: sections both portals share (`/roles`, `/admins`, `/settings`), or platform sections when switching to platform. An organisation only `next` such as `/kyc` lands a platform admin on home.
- Switching while a login is running drops its answer on screen, but the server has already acted: the try counts toward the lockout, a code may be emailed, and any trusted device session it returned is lost.
- The email does not carry across a switch, so an admin who typed it on the wrong page types it again (browser autofill usually fills it).
- "Remember for 30 days" on a shared computer lets anyone with the password skip the code for 30 days on that browser.
- `devCode` in the console is convenient but easy to forget; it must go when email lands.
- "Back to log in" stays active while a verify is running, so the admin can always leave a stuck code step. If that verify then succeeds, its answer is dropped (AC-15a): the code is used up and any trusted device token from it is lost, so the admin signs in again. Accepted on review (2026-12-07) over blocking Back.
- A code typed while a resend is running is ignored (AC-10) and the slots clear when the resend lands (AC-13). That code belongs to the old challenge the resend just replaced, and the "We sent a new code" notice says why the slots cleared. Accepted on review (2026-12-07).

**Neutral**:
- The directory keeps its old name (`0002-admin-sign-in-totp`) so existing links still work; the title now says emailed code.
- `verify.md` describes the first build and is replaced when `/develop` builds this update.
- Spec 0006 AC-19 (the mock triggers) is updated to point here.

## Follow-up

- [ ] Product: accept or change the backend's lockout (5 tries, 15 minutes, no attempts left on login) against the FRD's 3 tries with a Super Admin alert; and confirm whether the Super Admin is still notified.
- [ ] Product and design: the copy this spec chose for every alert, the platform intro line, and the "Check your email" step should be checked against the Figma designs.
- [ ] Design: an organisation picker for 409 `ORGANISATION_REQUIRED` (the backend returns `details.organisations` as `{ tenantSlug, name }`, and login accepts `tenantSlug`). Until then AC-7's message stands.
- [x] Design: whether `/sign-in` and `/platform/sign-in` should link to each other. Decided 2026-12-07: yes, both ways (AC-1a).
- [ ] Product and design: check the portal switch copy ("Platform admin? Sign in to the platform console", "Organisation admin? Sign in to your organisation") against Figma, which has no switch yet.
- [ ] Backend: confirm the production server never sends `devCode`, and tell the frontend when email sending lands so the AC-14 `STUB:` line can go.
- [ ] Backend: confirm a TENANT admin on `/platform/sign-in` (and the reverse) gets `INVALID_CREDENTIALS`, not `INVALID_PORTAL`.
- [ ] Forgot password (`/auth/password/forgot`, `reset`) has endpoints but no scope feature yet; enroll it with `/scope` if it is wanted.
- [ ] Feature 11 (session safeguards): the idle timeout, concurrent sessions, and the 4 hour cap stay there.
- [ ] Update the sign in worked example in `docs/design.md` (remember checkbox now present, emailed code, two routes).
