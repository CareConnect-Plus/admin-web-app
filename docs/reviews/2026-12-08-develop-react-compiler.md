# Review, develop, 2026-12-08

**Reviewed by**: Sonnet 5.5 (author on a different model)
**Scope**: 9 files (plus yarn.lock), uncommitted
**Verdict**: Approve with nits

## Summary
The change turns on the React Compiler and removes manual memoization from files the compiler handles, leaving the skipped files (TotpForm, useResendCode, useVerifyTotpController, useSignInController, data-table and others) on their manual memos. I ran the compiler over the changed files and read the output. The callbacks that matter stay referentially stable, and I found no effect loops or stale closures. The remaining points are about protecting that stability over time and about test coverage, not about a bug today.

## Minor
### 🟡 Stability now depends on the compiler, with nothing guarding it, `features/auth/components/SignInScreen.tsx:63`
**Problem**: isCurrent, handleChallenge, handleChallengeChange and handleBack are plain functions. TotpForm and useResendCode (both skipped by the compiler) put them in useCallback dependency arrays. Compiled output confirms each is cached once with the memo cache sentinel (they capture only a ref and state setters), so today they are stable. If SignInScreen ever gets a try/finally, an eslint-disable or another construct the compiler rejects, it is skipped silently and these become new functions each render. That would rebuild `onEnd`, `handleResent` and `resend` on every render in the uncompiled children.
**Why it matters**: The failure is silent. Nothing breaks visibly, and no test fails, but the memoization in the skipped files is quietly defeated.
**Suggested fix**: Keep the author's skip report script (or an equivalent check) in CI or a documented step, and add a short comment on the TotpForm and useResendCode props saying callers must pass stable callbacks.

### 🟡 Hooks that return functions have no stable identity contract, `components/patterns/data-table/use-table-params.ts:187`
**Problem**: clampPage, and the functions returned by useSignOut and useCompleteSignIn, used to be stable through useCallback. They are now stable only through compilation (compiled output for useSignOut is keyed on dispatch, portal, queryClient and router, so it changes with portal, as before). Current callers are safe: SignOutButton and AccountMenu use signOut only in click handlers, and the two controllers call completeSignIn only inside the Formik onSubmit, which Formik reads through an event callback. clampPage has no non-test caller yet, and the doc says to call it when the list response arrives, which is the pattern that usually goes into an effect dependency array.
**Why it matters**: A future list screen in a file the compiler skips (data-table.tsx already is) could put clampPage in effect deps and loop on a fresh function each render.
**Suggested fix**: Note in the useTableParams doc comment that clampPage is stable only when the hook is compiled and that effects should read it through a ref or an effect event.

### 🟡 Tests do not run the compiler, `vitest.config.ts:8`
**Problem**: Vitest uses `react()` with no compiler, so the 771 passing tests exercise the uncompiled source. The compiled behavior (cached handlers, the effect event wrapper, the early return in useShellNav) has only been checked by the build and by reading output.
**Why it matters**: Test signal is configured, so a gap in compiled coverage is a finding. A compiler bug or a Rules of React violation would not show up in tests.
**Suggested fix**: Run the auth and shell tests once with the Babel compiler plugin enabled (for example a second vitest project or a CI job) to confirm they match. Also, there is no test file for CredentialsForm, so the new useEffectEvent mount focus has no direct test; add one asserting the Password field is focused when initialEmail is set, and not on a later prop change.

## Nits
- ⚪ `features/auth/components/CredentialsForm.tsx:59`, `React.useEffect(() => onArrive(), [])` returns the call result; a block body `{ onArrive(); }` makes it clear no cleanup is returned.
- ⚪ `features/shell/hooks/useShellNav.ts:34`, the early return before the computation is fine for the compiler (hooks all run first), but a one line comment saying the stable object identity comes from the compiler would help the next reader.

## Strengths
- The author checked every file with the compiler logger and deliberately left skipped files on manual memos, rather than stripping them all.
- The useEffectEvent rewrite of the mount effect is correct for React 19.2.4: the event is only called inside an effect, the dependency array is empty on purpose, and the eslint-disable is gone so the file now compiles.
- Combobox `items` is cached by the compiler on isAsync, options, search and selected, so Base UI sees the same array between unrelated renders, and `options ?? []` is not recreated.
- useShellNav output is memoized in two stages, so consumers (AppShell, Sidebar, HomeWelcome) get stable visibleNav, and the signed out case returns the shared EMPTY constant.

## Test coverage
Existing tests cover clampPage and the auth and shell hooks, and they pass, but they run uncompiled. The CredentialsForm mount focus via useEffectEvent has no test. No test checks compiled output or that a skipped file stays on stable inputs.
