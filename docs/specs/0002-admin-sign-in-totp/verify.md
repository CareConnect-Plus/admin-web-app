# Verify: admin sign in with TOTP · spec 0002 · updated 2026-11-30

_Steps derived from spec 0002 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Test values (all `STUB:` lines in the two controllers): password `Wrong-Pass-123!` is always wrong, email `locked@careconnect.test` is always locked, code `000000` is expired, code `111111` is wrong, any other valid input succeeds.

## UI / manual

### Credentials step
- [ ] Visit `/sign-in` → centred card with the CareConnect logo, one `h1` "Welcome back", the line "Sign in with your admin email and password.", Email address, Password (with show and hide), a full width "Continue". No "Remember for 30 days", no "Forgot password", no SMS or phone wording → AC-1
- [ ] Submit empty → "Enter your email address" and "Enter your password"; focus moves to Email → AC-2, AC-3
- [ ] Email `not-an-email`, tab away → "Enter a valid email address" → AC-2
- [ ] Email of 255 characters → "Email address must be 254 characters or fewer" → AC-2
- [ ] Password `Short1!` (11 characters), then `NoSpecial12345` → each shows only the single password rule message → AC-3
- [ ] Password `Pass word 1234A` (a space as the special character) → accepted, no rule message → AC-3
- [ ] Email with leading and trailing spaces plus `Good-Pass-123!` → moves to the code step, and the step shows the trimmed email → AC-2, AC-4
- [ ] Valid credentials → card swaps to the code step in place, URL stays `/sign-in` with no email in it, still one `h1`, focus on the first code slot → AC-4
- [ ] `Wrong-Pass-123!` once → danger alert "Email or password is incorrect. You have 2 attempts left before your account is locked."; email kept, password empty with no error under it, focus in Password → AC-5
- [ ] `Wrong-Pass-123!` a second time → "…You have 1 attempt left…" (singular) → AC-5
- [ ] `Wrong-Pass-123!` a third time → the locked message; then `Good-Pass-123!` → still the locked message → AC-5, AC-6
- [ ] Two wrong passwords, then `Good-Pass-123!` → code step; "Use a different account", then `Wrong-Pass-123!` → "2 attempts left" again (the count was reset) → AC-5
- [ ] `LOCKED@careconnect.test` with `Good-Pass-123!` → "Your account is locked after 3 failed sign in attempts. A Super Admin has been notified and can unlock it."; both values kept; focus does not move → AC-6
- [ ] Locked email, then a wrong password on a normal email → "2 attempts left" (the locked email did not add to the count) → AC-6

### Code step
- [ ] On the code step → mobile icon tile, `h1` "Enter your authentication code", "Open your authenticator app and enter the 6 digit code for <email>.", 6 slots, "Verify and sign in", "Use a different account" → AC-7
- [ ] Press "Verify and sign in" with no code → "Enter the 6 digit code"; tab out of the empty slots → same message → AC-7
- [ ] Type 3 digits and press Enter → "Enter all 6 digits" → AC-7
- [ ] Type letters into a slot → nothing is entered → AC-7
- [ ] Type `000000` one digit at a time → submits by itself on the 6th digit; alert "Code expired. Please enter the current code from your authenticator app."; slots empty with no error under them; focus on slot 1 → AC-8, AC-9
- [ ] Type `111111` → alert "That code is not correct. Check your authenticator app and try again."; slots cleared, focus on slot 1 → AC-8, AC-10
- [ ] Type `111111` twice in a row with a screen reader on → the message is announced both times → AC-14
- [ ] Paste `123456` into slot 1 → every slot fills, it submits once (not twice), lands on `/` → AC-8, AC-11
- [ ] After landing on `/`, press browser Back → does not return to the code step → AC-11
- [ ] "Use a different account" → credentials step, email kept, password empty, no alert, focus in Password → AC-12

### Session and logout
- [ ] Visit `/` without signing in → no "Sign out" button → AC-13
- [ ] Sign in, then press "Sign out" on `/` → back on `/sign-in`; visit `/` → no "Sign out" → AC-13
- [ ] Sign in, then refresh `/` → "Sign out" is gone (state lives in Redux only) → AC-13

### Accessibility
- [ ] Whole flow by keyboard only (Tab, Enter, typing), with a visible focus ring on every stop → AC-16
- [ ] Each page and step has exactly one `h1` → AC-16
- [ ] With a screen reader: field errors focus and announce "N fields need attention"; danger alerts announce immediately → AC-14, AC-16
- [ ] The alert shows an icon plus text, never colour alone → AC-14

## Value sourcing
- [ ] Attempts left reads 2, then 1, from the controller's count; never 0 or negative (the 3rd shows the locked message) → Value sourcing: attempts left
- [ ] The email in the code step line is the trimmed email typed on step 1, including mixed case as typed → Value sourcing: email shown
- [ ] Signed in user in Redux DevTools: `{ id: "stub-admin", name: "Stub Admin", email: <the entered email>, role: "SUPER_ADMIN" }` and `lastActivity` set to the sign in time → Value sourcing: AdminUser
- [ ] After a successful code, the landing route is `/` → Value sourcing: landing route
- [ ] "Sign out" visibility follows `selectIsAuthenticated` → Value sourcing: Sign out

## Commands
- [ ] `yarn lint` → ESLint passes, then "Contrast check: all 45 pairs pass WCAG 2.2 AA." → AC-14
- [ ] `npx tsc --noEmit -p .` → no errors → AC-15
- [ ] Search for `STUB:` → every hit is inside `useSignInController` or `useVerifyTotpController` (`onSubmit` or the doc comment); none in components → AC-15
- [ ] Search `features/auth` for `useMutation`, `fetch(`, `axios` → no hits → AC-15

## Acceptance-criteria coverage
- AC-1 credentials layout · AC-2 email checks · AC-3 password rule · AC-4 step swap · AC-5 attempts and lockout · AC-6 locked email · AC-7 code step layout and checks · AC-8 auto submit and double submit · AC-9 expired code · AC-10 wrong code · AC-11 sign in and replace · AC-12 use a different account · AC-13 sign out · AC-14 alert · AC-15 code shape (Commands) · AC-16 keyboard and headings
