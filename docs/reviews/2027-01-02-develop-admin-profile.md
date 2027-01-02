# Review, develop, 2027-01-02

**Reviewed by**: claude-sonnet-5-6 (author on Opus) **Scope**: 57 files (47
tracked, 10 new), uncommitted **Verdict**: Approve with nits

## Summary

The change connects `/profile` to the real profile endpoints on the platform
portal: photo, password, emailed sign in codes and the login list, with a
details only view for tenant admins. The work is solid. Lost answers never claim
success or resend on their own, older reads are cancelled before newer answers
are stored, and the tests cover the hard paths. I found no blockers and no
majors. The three minors are about the header photo falling out of step, one
mock mode combination, and a silent wait after a code ends.

Checks run: `npx tsc --noEmit` was clean. ESLint was clean on
`features/profile`, `features/shell/components`, `features/auth`,
`mocks/handlers/profile.ts` and `mocks/handlers/auth.ts`. 266 tests in 18 files
passed (`features/profile`, `mocks`, `UserAvatar`). Nothing was run against the
real backend.

## Minor

### 🟡 The header can show a different photo from the page, `features/profile/components/PersonalInfoSection.tsx:41`

**Problem**: The page takes the photo from the profile query. The header and
account menus take it from Redux. Redux changes only after a successful upload,
the one read that follows a lost upload, or a fresh `/auth/me`. A profile read
that brings a new `avatarUrl` never reaches Redux. Two ways to see it: you
change your photo on another device and this tab reads the profile again on
focus. Or an upload saves, its answer is lost, and the read at
`useProfilePhotoController.ts:105` fails too (likely when the network just
dropped). A later read succeeds, you press Cancel, and the page shows the new
photo while the header keeps the old one until you reload. **Why it matters**:
AC-3 says a saved photo also shows in the header, and AC-9 says the header shows
the same photo as the page after a lost answer. **Suggested fix**: Copy
`avatarUrl` into Redux whenever the profile query returns new data, in one
place, so the upload and recheck paths need no special handling. Add a test
where the profile read and the signed in admin start with different photos.

### 🟡 Resend fails when `auth` is real and `profile` is mocked, `mocks/handlers/profile.ts:170`

**Problem**: The mock profile handler makes a `mock-challenge.` id. Resend goes
to `/auth/mfa/resend`, which belongs to the `auth` group. With `auth` in
`NEXT_PUBLIC_API_REAL` and `profile` left out, the real server gets an id it
never made. I did not call it, so the exact answer is unconfirmed, but the
contract says `CHALLENGE_INVALID`, which closes the dialog with "That code can
no longer be used". **Why it matters**: Mocked groups are meant to work with
mocked and real `auth` alike (spec 0006 AC-23). This only affects development,
but it looks like a product bug to whoever hits it. **Suggested fix**: Let the
profile group also answer resend for its own challenge ids, passing other ids
through. Or write down that the two groups must be switched together.

### 🟡 Nothing shows while the setting is read after a code ends, `features/profile/hooks/useEmailAuthController.ts:61`

**Problem**: `onEnd` closes the dialog first and then awaits the read. With a
dead or slow network the read can take about a minute (a 30 second timeout and
one retry). In that time there is no message, no busy state, and the switch
shows the old value and accepts a new click, which asks for another code. **Why
it matters**: You have just been locked out of a code and see nothing happen. A
second click can start a new request before you learn whether the first one
worked. **Suggested fix**: Treat the read as busy, the same way `isStarting`
does, so the switch is read only until the message shows.

## Nits

- ⚪ `features/profile/api/profileQueries.ts:47`, `store` also runs if you sign
  out while an upload is in flight, so it writes your profile into the cache
  `useSignOut` has just cleared. Another admin signing in on that tab within a
  few minutes could see it briefly. The window is very narrow, and I traced it
  in code only.
- ⚪ `features/admins/stubs/admins.ts:95`, the sample now holds `avatarUrl`
  twice (on the entry and on `admin`), so pick one when the admins screens are
  connected.

## Strengths

- `readProfile` and `store` cancel older reads before they fetch or write, and
  `profileQueries.test.ts` proves it with a held request.
- A used code is never reported as "not changed" without a fresh read, including
  the case where that read fails.
- A double press cannot send twice: the code dialog shares one in flight ref
  between verify and resend, and `Form` ignores a second password submit.
- The mock sign in keeps its old behaviour. The failing test codes moved into
  `refuseCode` unchanged, and skipping the code still happens only after the
  password check.
- The contract refresh changes nothing at runtime for sessions beyond the new
  "Password changed" label. The admins screens still run on stubs, so only their
  sample data changed.

## Test coverage

Good. The screen tests cover refusals, lost answers, resend, countdown, the
dialog closing rules, tenant view, accessibility and secrets staying out of
storage. The mock handlers test who may call and each refusal. Not covered: a
profile read that returns a different photo from the header's, and resend with
real `auth` and mocked `profile`.

For `/check verify` against the real backend: confirm that `avatarUrl` is a full
address. The page uses it as an image source as it is, and the contract only
says it works in an image tag. Also note for later that the refreshed contract
now requires a `reason` to suspend or deactivate an admin, which matters when
those screens are connected.
