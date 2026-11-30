# 0002. Admin sign in with TOTP, built UI first

**Date**: 2026-11-30
**Status**: In Progress

## Summary

This spec builds the admin sign in screens: email and password first, then a 6 digit code from an authenticator app (TOTP, a code that changes every 30 seconds), then the admin lands on the home page. The admin API is not ready, so there are no network calls yet. Each form has a controller hook (a custom React hook that holds the form state, the checks and the submit logic), like `useSignUpEmailController`, and for now the submit logic checks a few fixed test values so you can see every error state. When the API lands, you replace those few lines in each hook with the real call, and the screens stay the same.

## Requirements

**User stories**:
- As an admin, I want to sign in with my email, password and a code from my authenticator app so that only I can reach the portal with my account.
- As an admin who mistypes, I want a clear message that says what went wrong and how many tries I have left so that I don't lock myself out by accident.
- As an admin whose code has just rolled over, I want to be told to enter the current code so that I can finish signing in within the 30 second window.
- As the developer, I want to see and test every sign in state now, without the API, so that wiring the API later is a small, contained change.

**Acceptance criteria** (the contract):

*Credentials step*
- **AC-1**: Visiting `/sign-in` shows the `card` auth layout with `BrandLogo size="lg"`, the heading "Welcome back", the line "Sign in with your admin email and password.", an Email address field, a Password field (with the show and hide toggle), and a full width "Continue" button. There is no "Remember for 30 days" checkbox, no "Forgot password" link, and no SMS option or wording anywhere in the flow.
- **AC-2**: Email is trimmed and checked on submit and on blur: empty shows "Enter your email address"; an invalid address (Yup `.email()`) shows "Enter a valid email address"; more than 254 characters shows "Email address must be 254 characters or fewer".
- **AC-3**: Password is checked on submit and on blur (not trimmed). The Yup chain is `required` first, then one `.test`, so only one message shows at a time: empty shows "Enter your password"; a password that misses any FRD rule shows the single message "Password must be at least 12 characters and include an uppercase letter, a lowercase letter, a number and a special character." A special character is any character that is not a letter or a digit (`/[^A-Za-z0-9]/`, so a space counts). `Wrong-Pass-123!` passes the rules.
- **AC-4**: Submitting valid credentials that hit no test trigger swaps the card to the code step in place. The URL stays `/sign-in` (no email or other personal data in the URL). `SignInScreen` swaps the `h1` and the intro line for the step (one `h1` on the page at any time), the code step shows the email that was entered, and focus moves to the first code slot. Browser Back from the code step leaves `/sign-in` entirely (the step is not in history); that is accepted.
- **AC-5**: Submitting the password `Wrong-Pass-123!` shows a danger alert above the form: "Email or password is incorrect. You have 2 attempts left before your account is locked." The second consecutive time it reads "…You have 1 attempt left…" (singular). After each of these, the email is kept, the password is cleared (without validating), and focus moves to the Password field. The third consecutive time it shows the locked message from AC-6 instead, and from then on every submit on that page shows the locked message, even with a valid password (the account is locked; a reset is unreachable until the page reloads). A successful credentials submit resets the count. The count lives in the credentials controller, so "Use a different account" starts it again at 0; that is intended.
- **AC-6**: Submitting the email `locked@careconnect.test` (matched after trimming, ignoring case, with any valid password) shows the danger alert: "Your account is locked after 3 failed sign in attempts. A Super Admin has been notified and can unlock it." It does not add to the failure count. The values are kept and focus does not move.

*Code step*
- **AC-7**: The code step shows the heading "Enter your authentication code", the line "Open your authenticator app and enter the 6 digit code for <email>.", a 6 slot `OtpField` (digits only, one paste fills every slot), a full width "Verify and sign in" button, and a "Use a different account" text button. Submitting empty, or tabbing away from an empty code, shows "Enter the 6 digit code"; submitting fewer than 6 digits shows "Enter all 6 digits".
- **AC-8**: Typing or pasting the 6th digit submits the code at once with all 6 digits (never a stale 5 digit value); pressing "Verify and sign in" or Enter also submits. A second submit while one is running is ignored on every path, including the auto submit (which does not go through `Form`'s own guard).
- **AC-9**: Submitting `000000` shows the danger alert with the FRD wording: "Code expired. Please enter the current code from your authenticator app." The code clears with no error under it (`setFieldValue("code", "", false)` and `setFieldTouched("code", false, false)`), and once the submit has settled focus returns to the first slot.
- **AC-10**: Submitting `111111` shows the danger alert: "That code is not correct. Check your authenticator app and try again." The code clears and focus returns exactly as in AC-9.
- **AC-11**: Submitting any other 6 digit code dispatches `login` with `{ id: "stub-admin", name: "Stub Admin", email: <entered email>, role: "SUPER_ADMIN" }` (the `login` reducer also sets `lastActivity` to `Date.now()`) and calls `router.replace("/")`, so the browser Back button does not return to the code step.
- **AC-12**: "Use a different account" returns to the credentials step with the email kept, the password empty, any alert cleared, and focus on the Password field.

*Session and logout*
- **AC-13**: The home page (`/`) shows a "Sign out" button only while signed in. Pressing it dispatches `logout` and calls `router.replace("/sign-in")`. The signed in state lives only in Redux, so a page refresh signs the admin out.

*Shared pieces and code shape*
- **AC-14**: `components/ui/alert.tsx` exports an `Alert` with two tones, `danger` and `info`, built only from semantic tokens (`text-danger`, `bg-danger-tint`, `border-danger-border`, and the `info` equivalents), with a leading icon and a text message so tone never relies on colour alone. The `danger` tone renders `role="alert"`; `info` renders `role="status"`. It is announced only, never focused. On the sign in screen the alert is rendered with `key={formik.submitCount}`, so the same message shown twice in a row is announced again. It stays visible until the next submit or a step change; typing in a field does not clear it. `yarn lint` (including the contrast check) passes.
- **AC-15**: Form state, Yup schemas and submit logic live in two controller hooks, `features/auth/hooks/useSignInController.ts` and `features/auth/hooks/useVerifyTotpController.ts`, each returning `{ formik, isLoading, serverError }`. Components only render fields. Every test trigger line sits in the controllers' `onSubmit` and is marked with a `// STUB:` comment, so a search for `STUB:` finds every line to delete when the API lands. No React Query mutation and no `fetch` or `axios` call is added in this feature.
- **AC-16**: The whole flow works by keyboard alone, each page has exactly one `h1`, field errors are focused and announced by the existing `Form`, and server type errors are announced through the alert's live role.

## Decision

**Chosen option**: Option 1: Controllers with inline test triggers, no mutation

Build the sign in UI now with two Formik controller hooks whose `onSubmit` checks fixed, `STUB:` marked test values, on a single `/sign-in` route that swaps between the credentials step and the code step in place.

## Rationale

Context, options and reasoning: see [rationale.md](rationale.md).

## Feature design

**Data model sketch** (client side only, no persistence):

| Shape | Fields | Where it lives |
|---|---|---|
| `AdminRole` | string union: `"SUPER_ADMIN"`, `"CLINICAL_MANAGER"`, `"FINANCE_MANAGER"`, `"KYC_OFFICER"`, `"SUPERVISOR_MANAGER"`, `"SUPPORT_AGENT"`, `"READ_ONLY_VIEWER"` | `features/auth/types.ts` (feature 2 takes it over later) |
| `AdminUser` | `id: string`, `name: string`, `email: string`, `role: AdminRole`, all required | `features/auth/types.ts`; used as `AuthState.user` |
| `AuthState` (existing) | `isAuthenticated`, `user: AdminUser \| null`, `lastActivity` | `features/auth/reducer/authSlice.ts`; `login` now takes `AdminUser` and sets `lastActivity: Date.now()` |
| `SignInValues` | `email: string`, `password: string` | `useSignInController` (Formik), via `Yup.InferType` |
| `TotpValues` | `code: string` | `useVerifyTotpController` (Formik), via `Yup.InferType` |
| Screen state | `step: "credentials" \| "totp"`, `email: string` | `useState` in `SignInScreen` |
| Failure count | `number`, consecutive wrong credentials on this page | `useRef` in `useSignInController` |

The password is never put in Redux, the URL, or any state outside the credentials form.

**State transitions** (the sign in screen):

```
credentials --valid, no trigger--> totp
credentials --wrong password-----> credentials (alert: attempts left; 3rd time: locked)
credentials --locked email-------> credentials (alert: locked)
totp --000000 or 111111----------> totp (alert, code cleared)
totp --any other valid code------> signed in, replace("/")
totp --"Use a different account"-> credentials (email kept, password empty)
signed in --Sign out on home-----> signed out, replace("/sign-in")
any --page refresh---------------> signed out, credentials
```

**API surface**: none in this feature. The two `onSubmit` blocks are the seams the real calls go into. For the record, the contract this UI assumes (to agree with the backend in feature 2, not built here):

| Endpoint (assumed) | Method | Key inputs | Key outputs | Auth | Key errors the UI expects |
|---|---|---|---|---|---|
| sign in, step 1 | POST | `email: string` (req), `password: string` (req) | a challenge id for the TOTP step | public | wrong credentials with attempts left · account locked |
| verify TOTP, step 2 | POST | challenge id (req), `code: string` (req) | `AdminUser`, session cookie set | challenge | code expired · code wrong · challenge gone |
| sign out | POST | none | none | session | none that change the UI |

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Credentials submit | email, password | form inputs (`SignInValues`) |
| Credentials submit | attempts left (2, then 1) | `3 - failureCount` from the controller's `useRef`; later from the API's error response |
| Credentials submit | locked or wrong credentials outcome | `STUB:` checks on `locked@careconnect.test` and `Wrong-Pass-123!`; later the API |
| Code step | email shown in the instruction line | `email` in `SignInScreen` state, set by the credentials controller's `onSuccess(email)` |
| Code submit | expired or wrong outcome | `STUB:` checks on `000000` and `111111`; later the API |
| Code submit | `AdminUser` dispatched to `login` | `id "stub-admin"`, `name "Stub Admin"`, `role "SUPER_ADMIN"` fixed in the `STUB:` block; `email` from the screen state; later the API response |
| Code submit | landing route | `"/"` for every role (feature 6 adds the role based home) |
| Home | whether "Sign out" shows | `selectIsAuthenticated` from the auth slice |

**Key invariants**:
- No personal data (email, code, password) ever appears in the URL.
- No SMS, resend by text, or phone wording exists anywhere in the flow; the TOTP app is the only second factor.
- The password is not trimmed and not stored anywhere beyond the credentials form.
- Every stub line is inside a controller `onSubmit` and marked `// STUB:`; components contain no test values.
- A controller never shows a server type error as a toast; field problems go to the field, everything else to the `Alert`.

**Security model**:
- Sign in is public; everything after it is meant for signed in admins, but route guarding is feature 4's job and is not built here.
- In this build nothing is really protected: any valid looking credentials and code sign in as a Super Admin, and the session is a Redux flag. That is acceptable only because there is no backend or real data yet. The real gates (the lockout count, TOTP validity within the 30 second window, the 4 hour session, blocking concurrent sessions from different IPs, the Super Admin alert, and the immutable audit log of every login event) are all server side and arrive with the API.
- Compliance scope: admins reach health data, so the audit log and session rules in FRD F-AD-01 are not optional; they are recorded in Follow-up for the API half.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: valid credentials, then a code like `123456`, lands on `/` with "Sign out" visible and Back not returning to the code step, verifies **AC-4**, **AC-8**, **AC-11**, **AC-13**
- Failure case: `Wrong-Pass-123!` three times shows "2 attempts left", then "1 attempt left", then the locked message, verifies **AC-5**
- Failure case: `000000` shows the FRD expired message, clears the code and refocuses the first slot, verifies **AC-9**
- Validation: an 11 character password, and one with no special character, each show the single rule message, verifies **AC-3**
- Auth/permission: a signed out visit to `/` shows no "Sign out" button; after "Sign out", Back does not restore the signed in state, verifies **AC-13**

## Build plan

The build approach is Tracer Bullet, held to the UI layer because there is no API: first one thin happy path from `/sign-in` through both steps to `/` and back out, then thicken it with validation, each error state, and focus handling.

**Files this feature creates or changes** (and no others):
- `features/auth/types.ts` (new): `AdminRole`, `AdminUser`
- `features/auth/reducer/authSlice.ts` (change): `user` typed as `AdminUser`, `login` takes `AdminUser`
- `features/auth/hooks/useSignInController.ts` (new)
- `features/auth/hooks/useVerifyTotpController.ts` (new)
- `features/auth/components/SignInScreen.tsx` (new, client): step and email state, headings, renders one form
- `features/auth/components/CredentialsForm.tsx` (new, client)
- `features/auth/components/TotpForm.tsx` (new, client)
- `features/auth/components/SignOutButton.tsx` (new, client)
- `components/ui/alert.tsx` (new)
- `components/form/text-field.tsx` (change): `autoFocus?: boolean` added to `TextFieldProps`
- `app/sign-in/page.tsx` (new, server component): `metadata` title "Sign in", renders `<AuthLayout variant="card"><SignInScreen /></AuthLayout>`
- `app/page.tsx` (change): renders `SignOutButton`

**Controller shape** (both follow `useSignUpEmailController` and `docs/design.md`):
- `useSignInController({ initialEmail, onSuccess })`: `useFormik` with `SignInValues` and the Yup schema; `onSubmit` clears `serverError`, then runs the `STUB:` checks in this order: (1) email equals `locked@careconnect.test` after trim, ignoring case → locked message, count unchanged; (2) failure count is 3 or more → locked message; (3) password is `Wrong-Pass-123!` → add 1 to the count, and on reaching 3 show the locked message, otherwise the attempts left message, then clear the password without validating. On success it resets the count and calls `onSuccess(email.trim())`. Returns `{ formik, isLoading: formik.isSubmitting, serverError }`.
- `useVerifyTotpController({ email })`: `useFormik` with `TotpValues`; `onSubmit` clears `serverError`, runs the `STUB:` checks (`000000`, `111111`; on either it sets the message and calls `setFieldValue("code", "", false)` and `setFieldTouched("code", false, false)`), and on success dispatches `login` and calls `router.replace("/")`. Returns `{ formik, isLoading: formik.isSubmitting, serverError }`.
- `TotpForm` passes `onComplete` to `OtpField` as an async handler: return at once if `formik.isSubmitting`; otherwise `await formik.setFieldValue("code", code)` and then `formik.submitForm()`, so the submit sees all 6 digits. (The `Form` guard covers only Enter and the button.)
- Focus: add `autoFocus?: boolean` to `TextFieldProps` (it already spreads extra props onto `Input`); `CredentialsForm` sets it on Password when `initialEmail` is set, and after a wrong password it focuses Password again (for example through a ref on a wrapper and `querySelector("input")`). `TotpForm` holds a ref on a wrapper around `OtpField` and, in one effect keyed on `serverError` (and running once on mount), focuses `wrapper.querySelector("input")` once `formik.isSubmitting` is false. `OtpField` and `Otp` stay unchanged.

**Tasks**:
1. Add `features/auth/types.ts`, type the auth slice's `user` and `login` with `AdminUser`, and set `lastActivity` in `login`, satisfies **AC-11**
2. Add `components/ui/alert.tsx` (`danger` and `info` tones, icon plus text, `role="alert"` or `role="status"`); add its text and tint pairs to `design/contrast-pairs.json` if missing and run `yarn lint`, satisfies **AC-14**
3. Thin thread: `app/sign-in/page.tsx`, `SignInScreen`, `CredentialsForm` and `useSignInController` (schema and success path only), `TotpForm` and `useVerifyTotpController` (success path only), and `SignOutButton` on `/`, so a full sign in and sign out works end to end, satisfies **AC-1**, **AC-4**, **AC-7**, **AC-11**, **AC-13**, **AC-15**
4. Credentials validation messages, including the single password rule test, satisfies **AC-2**, **AC-3**
5. Credentials `STUB:` triggers: wrong password with the attempts count, lock on the 3rd, locked email, all shown in the `Alert`, satisfies **AC-5**, **AC-6**, **AC-15**
6. Code validation, auto submit on the 6th digit, and the `STUB:` triggers for expired and wrong codes in the `Alert`, satisfies **AC-7**, **AC-8**, **AC-9**, **AC-10**, **AC-15**
7. "Use a different account" (email kept, password empty, alert cleared) and focus handling as in *Controller shape*: add `autoFocus?` to `TextFieldProps`, first code slot on entering the code step and after a code error, Password after a wrong password and on returning to step 1; key the `Alert` on `submitCount`, then test a paste of a full code and the same wrong code twice with a screen reader, satisfies **AC-4**, **AC-5**, **AC-8**, **AC-9**, **AC-10**, **AC-12**, **AC-14**, **AC-16**
8. Keyboard only pass through the whole flow and a check for one `h1` per page and no SMS wording, then `yarn lint`, satisfies **AC-1**, **AC-16**

## Consequences

**Positive**:
- Sign in, the gate to every other screen, exists from week 1, so features 6 to 8 can be built and demoed behind it.
- Every state the FRD and scope describe is visible and testable before the backend is ready.
- Very little code: two hooks, four small components, one alert, one route, and no new libraries.

**Negative / tradeoffs**:
- The controllers' `onSubmit` blocks are partly rewritten when the API lands (add the call, map its errors, switch `isLoading` to the mutation's `isPending`).
- Until then, anyone can "sign in" as a Super Admin with any valid looking credentials. Do not point a real backend or real data at a deploy of this build.
- Submits resolve instantly, so the loading spinner and double submit guard are hard to see during development.
- A refresh signs the admin out, which will feel odd while you develop later features behind sign in.
- The scope's done line for feature 5 (GA) cannot be fully ticked from this spec alone: the role based home, the real lockout, and server side logout wait for the API and feature 6.

**Neutral**:
- `AdminRole` and `AdminUser` live in `features/auth/types.ts` until feature 2 moves the shared domain types.
- `docs/design.md`'s worked sign in example (with "Remember for 30 days", "Forgot password", a toast, and `/sign-in/verify`) no longer matches the real build and should be updated to point at these controllers.
- The new `Alert` becomes a shared primitive that later features (for example the FX feed down banner) can reuse.

## Follow-up

- [ ] When the admin API contract exists: replace every `STUB:` block with the real calls (via feature 3's client once designed), map the API's error codes to the messages in AC-5, AC-6, AC-9 and AC-10, and agree the assumed contract above with the backend (feature 2).
- [ ] Ask product whether a wrong TOTP code counts toward the 3 attempt lockout (the FRD says "3 consecutive failed login attempts"; this build counts wrong credentials only).
- [ ] Ask product to confirm the wording this spec chose where the FRD has none: wrong credentials with attempts left, locked account, and wrong code.
- [ ] Feature 4 (permissions and route guarding): redirect signed out visits away from protected routes, and signed in visits to `/sign-in` away to `/`.
- [ ] Feature 6 (app shell): move `SignOutButton` into the header and add the role based home that AC-11 currently sends to `/`.
- [ ] Feature 11 (session safeguards) and the API half of this feature: real httpOnly session, 4 hour cap, 30 minute idle timeout, concurrent session ending, and server side logout.
- [ ] Update the sign in worked example in `docs/design.md` to match this spec (no remember or forgot links, inline alert, single route).
