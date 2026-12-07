# Verify: admin sign in with an emailed code · spec 0002 · updated 2026-12-07

_Steps derived from spec 0002 acceptance criteria (the 2026-12-07 update).
`/check verify` runs these; `/test` locks the durable ones._

The screens follow the Figma frames (`4052:16994` tenant sign in, `4052:17044`
and `4052:17094` the code step, `4052:17393` platform sign in), so the copy on
screen is Figma's. Where it differs from the spec's wording, Figma wins (see
"Copy" at the end).

Before you start: in mock mode leave `NEXT_PUBLIC_API_REAL` empty (restart the
dev server after a change). Mock test values (`mocks/fixtures/auth.ts`):
password `Wrong-Pass-123!` is wrong; `locked@`, `disabled@`, `suspended@`,
`multi@careconnect.test` each fail their own way; the code is always `123456`
(printed in the console); `000000` expired, `111111` wrong (4 attempts left),
`222222` no longer valid, `333333` too many codes.

## UI / manual

### Credentials step
- [ ] Visit `/sign-in` → split layout (photo left, form right), logo, one `h1` "Welcome back", "Welcome back! Please enter your details.", Email address, Password (show and hide), an unchecked "Remember for 30 days", a full width "Sign in". No "Forgot password", no SMS or authenticator wording → AC-1
- [ ] Visit `/platform/sign-in` → the same form in a centred card with the large logo; tab title "Platform sign in" → AC-1
- [ ] Submit empty → "Enter your email address" and "Enter your password", focus on Email → AC-2, AC-3
- [ ] Password `Short1!`, then `NoSpecial12345` → only the single password rule message → AC-3
- [ ] Valid credentials on `/sign-in` → Network shows `POST /auth/login` with `portal: "TENANT"` and `rememberDevice: false`; on `/platform/sign-in` with "Remember" ticked → `portal: "PLATFORM"`, `rememberDevice: true` → AC-4 (Value sourcing: portal sent)
- [ ] `Wrong-Pass-123!` → danger alert "Email or password is incorrect." (no count), email kept, password empty with no error under it, focus in Password → AC-5
- [ ] `locked@careconnect.test` → "Too many failed sign in attempts. Your account is locked for 15 minutes. Please try again later.", values kept → AC-6
- [ ] `disabled@`, `suspended@`, `multi@careconnect.test` → the disabled, suspended, and "more than one organisation" messages, values kept → AC-7

### Code step
- [ ] Valid credentials → a plain white page (no photo, no card), mail tile, one `h1` "Check your email", "Code sent to k***@careconnect.test", "OTP code" with 6 slots, "Verify email", "Didn't receive the email? Resend in 1:00" counting down, "Back to log in"; focus in the first slot; URL unchanged → AC-4, AC-9, AC-13
- [ ] Console shows `[dev] Sign in code for k***@careconnect.test: 123456` exactly once; the code is nowhere on screen → AC-14 (Value sourcing: dev console code)
- [ ] Paste `123456` → submits at once and lands home (or on a safe `next`); Back does not return to the code step → AC-10, AC-15
- [ ] `111111` → "That code is not correct. You have 4 attempts left.", slots cleared, focus in the first slot → AC-11 (Value sourcing: attemptsRemaining)
- [ ] `000000` → "This code has expired. Request a new code below.", slots cleared → AC-11
- [ ] `222222` → back on "Welcome back" with "This sign in attempt is no longer valid. Please sign in again.", email and "Remember" kept, password empty, focus in Password → AC-12
- [ ] `333333` → back on "Welcome back" with "Too many incorrect codes. Please sign in again." → AC-12
- [ ] "Back to log in" → credentials step, email kept, no alert → AC-12
- [ ] On a fresh code step (focus in the empty first slot), one mouse click on "Back to log in" returns to the credentials step, and once the countdown ends one mouse click on "Click to resend" sends a new code; no "Enter the 6 digit code" appears while the mouse is pressed → AC-12, AC-13
- [ ] Wait for the countdown to reach 0 → "Click to resend"; press it → info alert "We sent a new code to k***@careconnect.test.", countdown back at 1:00, new code in the console, focus in the first slot → AC-13, AC-14
- [ ] Switch to another tab for 30 seconds and come back → the countdown shows the right time, not a paused one → AC-13 (Value sourcing: resend countdown start)
- [ ] Resend five times (shorten the wait with the devtools override, or a `server.use` in a test) → the resend line disappears; a sixth try is not offered → AC-13 (Value sourcing: whether resend shows)

### Redirects follow the portal
- [ ] Signed out, visit `/tenants/abc` → `/platform/sign-in?next=%2Ftenants%2Fabc`; visit `/kyc` → `/sign-in?next=%2Fkyc` → AC-16 (Value sourcing: signed out visit)
- [ ] Sign in as `platform@careconnect.test` on `/platform/sign-in`, then Sign out → plain `/platform/sign-in`; as `kyc@` on `/sign-in` → plain `/sign-in` → AC-16 (Value sourcing: sign out)
- [ ] Signed in as `kyc@`, visit `/platform/sign-in` → sent to your own home, still signed in → AC-16
- [ ] Keyboard only through both routes and both steps: every control reachable, visible focus, one `h1` per page → AC-18

### Real backend
- [ ] Set `NEXT_PUBLIC_API_REAL=auth`, restart, sign in on the right route with a real admin account, take the code from the console (`devCode`) → you land in the app → AC-4, AC-14, AC-15

## Commands
- [ ] `yarn test` → all pass, including `features/auth/components/SignInFlow.test.tsx` → AC-1, AC-4 to AC-7, AC-9, AC-12 to AC-15
- [ ] `npx vitest run features/auth/hooks/useVerifyTotpController.test.tsx` → stale answers dropped, no verify while a resend runs → AC-10, AC-15a
- [ ] `npx vitest run features/auth/challenge.test.ts` → no console line in production → AC-14
- [ ] `npx vitest run features/permissions/routes.test.ts lib/api/sessionEnd.test.ts` → portal routing, nested paths, `getPortal` read before `logout` → AC-16
- [ ] `npx vitest run features/auth/api/authApi.test.ts` → the mock answers with the real codes and shapes → AC-19
- [ ] `npx tsc --noEmit` and `yarn lint` (contrast check included) → clean → AC-18
- [ ] `grep -rn "STUB:" features/auth --include=*.ts --include=*.tsx | grep -v test` → only the `devCode` console line in `features/auth/challenge.ts` → AC-17

## Acceptance-criteria coverage
- AC-1 credentials steps 1 and 2, flow test · AC-2, AC-3 validation steps · AC-4 portal step, code step · AC-5 to AC-7 error steps · AC-8 trusted device (flow: tick "Remember", sign in, sign out, sign in again with no code) · AC-9 code step · AC-10 paste step, controller test · AC-11 wrong and expired steps · AC-12 back to log in steps · AC-13 resend steps · AC-14 console steps, `challenge.test.ts` · AC-15 correct code step · AC-15a controller test · AC-16 redirect steps · AC-17 STUB grep · AC-18 keyboard step, lint · AC-19 `authApi.test.ts`

## Copy (Figma over spec, chosen during /develop on 2026-12-07)
"Welcome back! Please enter your details." on both routes · "Remember for 30 days" · "Sign in" · "Code sent to …" (no expiry line) · "OTP code" · "Verify email" · "Didn't receive the email? Click to resend" (or "Resend in m:ss") · "Back to log in". The alert messages are the spec's.

## Portal switch · updated 2026-12-07
_Steps derived from spec 0002 AC-1a (and AC-1, AC-18). One step per new Value sourcing row is included (switch target and copy, and `next`)._

### UI / manual
- [ ] Open `/sign-in?next=%2Fsettings` → under "Sign in" the line reads "Platform admin? Sign in to the platform console"; the link is underlined → AC-1a
- [ ] Click it → URL is `/platform/sign-in?next=%2Fsettings`, card layout, empty form, no alert → AC-1a (switch target, `next` source)
- [ ] Sign in there as `platform@careconnect.test` (mock code `123456`) → lands on `/settings` → AC-1a, AC-16
- [ ] Open `/sign-in?next=%2Fkyc`, switch, sign in as `platform@careconnect.test` → lands on `/` (`/kyc` is organisation only) → AC-1a, AC-15
- [ ] Open `/platform/sign-in` with no query → line reads "Organisation admin? Sign in to your organisation"; clicking goes to plain `/sign-in` → AC-1a (copy per portal, no query)
- [ ] On `/sign-in`, type an email and tick "Remember for 30 days", then switch → the platform form is empty and unticked → AC-1a (nothing but `next` carries)
- [ ] Reach the code step on either route → no switch line shows; "Back to log in" is there → AC-1a
- [ ] Keyboard only: Tab from "Sign in" reaches the switch link, Enter follows it; cmd click opens it in a new tab; browser Back returns to the first page → AC-1a, AC-18

### Commands
- [ ] `yarn test features/auth` → passes, including `PortalSwitch.test.tsx` → AC-1a
- [ ] `yarn lint` and `npx tsc --noEmit` → clean → AC-18

### Acceptance criteria coverage
- AC-1a: all UI steps above, and `PortalSwitch.test.tsx`, `SignInScreen.test.tsx`, `SignInFlow.test.tsx` (code step) · AC-1: steps 1, 5 · AC-18: keyboard step and commands
