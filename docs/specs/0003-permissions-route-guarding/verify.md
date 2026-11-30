# Verify: Permissions & route guarding · spec 0003 · updated 2026-11-30 · verified 2026-11-30
_Steps derived from spec 0003 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Stub sign in: any password that meets the rules (for example `Correct-Pass-123!`), any code other than `000000` or `111111`. A refresh signs you out, so move between pages with links or client navigation after signing in.

## UI / manual
- [x] Signed out, open `/kyc?tab=pending` → the page never flashes; you land on `/sign-in?next=%2Fkyc%3Ftab%3Dpending` → AC-8
- [x] From there, sign in as `kyc@careconnect.test` → you land on `/kyc?tab=pending` with the `h1` "KYC queue" and tab title "KYC queue" → AC-4, AC-9, AC-17
- [x] Open `/sign-in?next=%2Fkyc` and sign in as `support@careconnect.test` → you land on `/` (support may not open `/kyc`) → AC-9, AC-17
- [x] As `support@`, go to `/kyc` → sent to `/` with one "You do not have access to that page." info toast; the KYC page never renders → AC-11, AC-17
- [x] As `support@`, go home, then to `/kyc` again → the toast shows a second time → AC-11
- [x] Add a throwaway `app/(admin)/scratch/page.tsx`, open `/scratch` while signed in → sent home with the toast and one console warning `[permissions] No ROUTE_PERMISSIONS entry for /scratch. Access denied.`; delete the file after → AC-12
- [x] Signed in with an empty permission list (see the next step) → `/` still renders, no redirect loop → AC-13
- [x] Signed in as Super Admin on `/kyc`, dispatch `auth/setPermissions` with payload `[]` in Redux DevTools → sent home with the toast, no reload; any `<Can>` / `useCan` on screen updates at once → AC-2, AC-5, AC-15
- [x] Press "Sign out" on `/` → you land on plain `/sign-in` with no `next` → AC-14
- [x] Signed in, go to `/sign-in?next=%2Fkyc` → the form never shows; you are sent to `/kyc` if allowed, else `/` → AC-10
- [x] Open `/sign-in?next=` with each of `//evil.example`, `/\evil.example`, `https://evil.example`, `/sign-in`, `/kyc/%E0%A4%A`, then sign in → every one lands on `/` → AC-6, AC-9
- [x] Sign in as each of the 7 stub emails (`clinical@`, `finance@`, `kyc@`, `supervisors@`, `support@`, `readonly@`, any other) → `/` opens for all; `/kyc` opens only for `kyc@`, `readonly@` and the Super Admin email → AC-4, AC-16
- [x] Sign in as `readonly@careconnect.test`, inspect `auth.user.permissions` in Redux DevTools → every name ends in `.view`, and `roles.view`, `admins.view`, `config.view` are absent → AC-3, AC-16
- [ ] After a deny redirect, check with a screen reader that the toast is announced politely and focus lands sensibly on the home page → AC-11
- [x] Search the code: no permission based `disabled` prop anywhere in `features/permissions/` → AC-5

## Value sourcing
- [x] Sign in with ` KYC@CareConnect.test ` (spaces, mixed case) → role is KYC Officer (email to role table trims and ignores case) → AC-4
- [x] After a stub sign in, `auth.user` has `id: "stub-kyc_officer"`, `name: "Stub KYC Officer"`, and `permissions` equal to `DEFAULT_ROLE_PERMISSIONS.KYC_OFFICER` → AC-4
- [x] Landing route comes from `next` (already decoded): `next=%2Fkyc%3Ftab%3Dpending` keeps the query on landing → AC-9
- [x] `useCan` / `<Can>` read the live list: change it with `setPermissions` and the answer flips without a reload; signed out it is always false → AC-5, AC-15
- [x] Guard decision follows `usePathname()`: `/kyc/123` and `/kyc/` behave like `/kyc`; `/kycx` and `/KYC` are unmapped (404 if no page) → AC-6
- [x] The guard's `next` keeps the query: signed out on `/kyc?a=1&b=2` → `next=%2Fkyc%3Fa%3D1%26b%3D2` → AC-8
- [x] Toast text and tone: exactly "You do not have access to that page.", info tone, closes after about 5 seconds → AC-11
- [x] The toast does not repeat while you stay put (`lastDeniedPath`), and shows again after an allowed page in between → AC-11
- [x] The unmapped warning appears under `yarn dev` and not under `yarn build && yarn start` → AC-12

## Commands
- [x] `yarn lint` → no errors → all
- [x] `yarn build` → succeeds; routes `/`, `/kyc`, `/sign-in` listed, no `app/page.tsx` left → AC-7
- [x] `npx tsc --noEmit -p .` → clean; `PERMISSIONS` has exactly 38 unique names → AC-1

## Acceptance-criteria coverage
- AC-1 commands · AC-2 DevTools `setPermissions` step · AC-3 readonly step · AC-4 the 7 email step and value sourcing · AC-5 `useCan` / `<Can>` steps · AC-6 `next` rejection and path steps · AC-7 build step · AC-8 signed out deep link · AC-9 return trip and rejection steps · AC-10 signed in `/sign-in` · AC-11 deny toast steps · AC-12 scratch page · AC-13 empty list on `/` · AC-14 sign out · AC-15 live change · AC-16 seven role pass · AC-17 `/kyc` placeholder
