# 0002. Admin sign in with TOTP: rationale

The decision record behind [index.md](index.md). `/develop` builds from
`index.md`; this file explains why.

## Context

> ⚠️ Premise note: the scope row for feature 5 is a GA feature and the first strand of a Tracer Bullet, which normally means one real thread through every layer. This build stops at the UI: the API client and mock layer (feature 3), the shared domain types (feature 2) and route guarding (feature 4) have no spec yet, and the admin API has no contract. So this spec delivers the full screen behaviour against fixed test values, and three items in the scope's done line (a home suited to your role, the real lockout, and logout ending the server session) can only be fully met once the API and feature 6 land. Treat this spec as the UI half of feature 5; the API half is a follow up, not a reason to wait.

CareConnect admins (seven roles, from Super Admin to Read Only Viewer) reach patient, carer, payroll and audit data, so the FRD (F-AD-01) sets strict rules for getting in: email and password, then a TOTP code from an authenticator app as the only second factor (no SMS anywhere), a lock after 3 failed attempts with the Super Admin notified, and a fixed 4 hour session. Passwords must be at least 12 characters with an uppercase letter, a lowercase letter, a digit and a special character. The FRD gives exact wording for an expired code, but none for a wrong password, a wrong code, or a locked account.

The kit from spec 0001 already provides what the screens are built from: `AuthLayout` (with a `card` variant for the Platform admin console), `BrandLogo`, the Formik form kit (`Form`, `TextField`, `OtpField`, `SubmitButton`), status tokens, and the controller pattern in `docs/design.md`. It does not have an inline alert. The existing `authSlice` holds `isAuthenticated` and a `user` with no role.

The team wants the form logic in controller hooks, like `useSignUpEmailController` from the backbone web project, and wants few abstractions. Without a decision here, the first build would invent its own stub, its own error wording, and its own step routing, and each later auth feature (11 session safeguards, 13 admin accounts) would build on whatever it guessed.

## Options considered

### Option 1: Controllers with inline test triggers, no mutation

Each controller's `onSubmit` compares the submitted values to a few fixed test values (a password, an email, two codes) and either sets an error message or moves on. No React Query hook and no fake API module exist; the controller is the only place with submit logic.

**Pros**:
- The fewest files and layers: two hooks, three small components, one alert.
- Every error state the FRD and scope name can be seen and tested today.
- The stub lines are greppable (`STUB:`) and live in exactly two `onSubmit` blocks.

**Cons**:
- When the API lands, each controller's `onSubmit` is partly rewritten (add `mutateAsync`, map errors) and `isLoading` switches from `formik.isSubmitting` to the mutation's `isPending`.
- Loading states are instant, so the spinner and the double submit guard are barely visible during development.

### Option 2: React Query mutations over a stub function

`features/auth/api/` holds `useSignIn` and `useVerifyTotp`, each a `useMutation` whose `mutationFn` waits a moment and returns scripted results. The controllers look exactly like `useSignUpEmailController` (`mutateAsync`, `isPending`).

**Pros**:
- When the API lands, only the two `mutationFn` bodies change; controllers and screens stay untouched.
- The loading state is real and visible.

**Cons**:
- Adds an API module and a fake error shape that feature 3 (API client and mock layer) will probably replace with its own conventions anyway.
- One more layer to read, against the team's wish for few abstractions.

### Option 3: Wait for feature 3's mock layer

Build the screens on the shared API client and mock layer, so the stub is the real mock that every feature uses.

**Pros**:
- No throwaway stub code at all; the switch to the real endpoint is a config flag.

**Cons**:
- Feature 3 has no spec yet, so sign in, the first strand of Slice 1, is blocked behind two undesigned features with about 9 weeks to the deadline.

## Rationale

The force that matters most is time against dependencies: sign in is the first strand of Slice 1 and has to exist before the shell, the KYC queue and every later feature can be reached, yet the API, the contract (feature 2) and the mock layer (feature 3) are all undecided. Waiting (Option 3) stalls the whole slice. Between the two ways to build now, Option 2 was my recommendation because it makes the API switch a two function change. You chose Option 1, and it is a sound call here: you asked for few abstractions, and a fake API module now would set an error shape and folder layout that feature 3 is likely to overrule, so the "easy swap" Option 2 promises is not guaranteed anyway. The cost you are consciously accepting is that each controller's `onSubmit` is partly rewritten when the API lands; the `STUB:` markers keep that change small and easy to find.

One route with two steps (rather than `/sign-in` then `/sign-in/verify`) keeps the email out of the URL (a `docs/design.md` rule), needs no storage to carry the step between pages, and makes a refresh fall back to the credentials step, which is the safe result: a real TOTP challenge would be gone after a refresh anyway. The step and the email live in `useState` in the screen component, the simplest place that both forms can reach.

Server type errors (wrong credentials, locked, expired or wrong code) appear in an inline alert above the form instead of a toast, because they stay next to the fields the admin is fixing and do not pile up across retries; the existing `Form` already handles field errors with focus and a polite announcement, so the alert covers only what no single field owns. The wrong credentials message never says which field was wrong (so it does not reveal which emails exist) but does say how many attempts are left, since the FRD locks the account after 3 and an admin deserves a warning first. The signed in state stays in Redux only, because any storage written now would be replaced by the real httpOnly session cookie, and a refresh that signs you out is honest while there is no real session.

## Update 2026-12-07: matching the real backend

### Context

The admin backend now exists on the dev server, and its sign in works differently from the FRD and from the first version of this spec. The second factor is a 6 digit code the server emails (the login description calls the step "Check your email"), not an authenticator app. The server locks an account after 5 failed logins for 15 minutes (429 `TOO_MANY_ATTEMPTS`) and does not say how many tries are left on a wrong password; only a wrong code carries `details.attemptsRemaining`. A code lasts 10 minutes, can be resent after 60 seconds, at most 5 times. Login accepts `portal` (`TENANT` or `PLATFORM`), `rememberDevice` (a 30 day trusted device), and `tenantSlug`, which an admin needs only after a 409 `ORGANISATION_REQUIRED`. Until email sending lands, `challenge.devCode` holds the code on dev. A probe of the dev server on 2026-12-07 confirmed 401 `INVALID_CREDENTIALS` ("Invalid email or password.") for an unknown email, 400 `CHALLENGE_INVALID` for a stale challenge, and that a login without `portal` is accepted.

Spec 0006 already moved both controllers onto `authApi`, so the plumbing (tokens, refresh, trusted devices) is real. What is wrong is what the screens say and decide: authenticator app copy, a local 3 try counter that can disagree with the server, `ACCOUNT_LOCKED` (a code that does not exist), no resend, and no portal. The Figma designs have no organisation picker.

### Options considered

**Option A: Ask the backend to match the FRD** (TOTP, 3 tries, Super Admin alert). Keeps the FRD intact, but blocks sign in on backend work nobody has scheduled, and the backend team chose email codes deliberately (the contract documents it). Rejected for now; raised with product in Follow-up.

**Option B: Map the codes only.** Change the copy and error mapping, leave out resend, remember device and the platform route. Smallest change, but an expired code would strand the admin with no way forward except starting over, and Super Admins would have no portal of their own. Rejected.

**Option 4 (chosen): Adapt the flow in place to the contract.** Keep the screen and controllers, follow the server for every rule, and add the three pieces the contract expects (resend, remember device, the platform route). Cost: the FRD and the build disagree until product decides.

### Rationale

The backend is the gate for sign in, so the client must say what the server decides and nothing else; a local counter that says "1 attempt left" when the server allows 3 more is worse than no count. That is why the counter goes and the copy says "Email or password is incorrect." with no number. Resend is part of the contract (a 10 minute code with a 60 second cooldown assumes it), so leaving it out would turn a normal expired code into a dead end.

You chose two routes for the portal (over a single route that sends no portal, which I had recommended). Two routes make the portal explicit, match the FRD's separate Super Admin console, and let each redirect land the admin on their own page. The cost is two entry points and the risk of the wrong one; you chose no link between them, so the guard and session end must route by portal (AC-16) to keep admins on the right page. You chose the console for `devCode` over showing it on screen, which keeps the screens identical to production. You added "Remember this device", which the trusted device storage from spec 0006 already supports. With no picker in Figma, a 409 shows a clear message instead of a screen nobody has designed.

The error copy for codes the FRD never names (disabled, suspended, organisation required, challenge gone, resend limit) is my recommendation, written to say what happened and what to do next, and flagged in Follow-up for a check against Figma.

## Update 2026-12-07: linking the two sign in pages

### Context

The first update made two sign in routes and chose no link between them. In use, that leaves an admin on the wrong page with no way across: a Super Admin who opens `/sign-in` sees only "Email or password is incorrect." and has to know the other address by heart. The same happens the other way round, more rarely. The guard and session end already route by portal (AC-16), so this only bites when someone types or bookmarks the wrong address, or when a section both portals share (such as `/settings`) sends a Super Admin to the organisation page.

### Options considered

**Direction.** Both ways (chosen), platform to organisation only, or organisation to platform only. A one way link from the platform page keeps the platform address out of view of organisation admins but leaves the stuck Super Admin stuck, which is the main case this fixes.

**Copy.** A role question ("Platform admin? Sign in to the platform console") (chosen) or a plain switch ("Sign in as a platform admin"). People recognise their role faster than a portal name, and the question form reads as a hint rather than a second call to action next to "Sign in".

**What carries across.** `next` only (chosen), nothing, or `next` plus the email held in `sessionStorage` (browser storage that lasts for the tab). Carrying the email in the URL was ruled out by the existing rule that no personal data goes in the address bar.

### Rationale

The server checks the portal on every login, so the platform address being visible gives nobody access. Hiding it only protects against curiosity, and it costs real admins a dead end. That is why the link goes both ways.

`next` comes along because of one real case: a signed out visit to a section both portals share (`/roles`, `/admins`, `/settings`) goes to `/sign-in`, so a Super Admin bounced from `/settings` who switches still lands on `/settings`. Most `next` values are organisation only (such as `/kyc`), and a platform admin who switches with one of those lands on home. That is a smaller win than it first looked (the cross check caught it), but it costs only a query string. The link passes it through unchanged, and `resolvePostSignInPath` already turns any path the admin's portal or permissions do not allow into home, so there is nothing new to validate and no outside redirect is possible. The email stays behind: putting it in `sessionStorage` would add client state for a field the browser usually autofills, and the email the admin typed is the one most likely to be wrong for the other portal anyway.

The switch sits under the button on the credentials step only. The code step already has "Back to log in", and switching portals in the middle of a challenge would leave that challenge orphaned.
