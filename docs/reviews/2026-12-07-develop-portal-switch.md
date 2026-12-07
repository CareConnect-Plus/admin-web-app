# Review, develop (portal switch), 2026-12-07

**Reviewed by**: Sonnet 5.5 (author on another model)
**Scope**: 9 files (5 code/test, 4 docs), uncommitted
**Verdict**: Approve with nits

## Summary
Adds `PortalSwitch`, a line under the credentials form that links `/sign-in` and `/platform/sign-in` to each other and carries only a non empty `next` (encoded once with `URLSearchParams`). `SignInScreen` renders it as the next sibling of `CredentialsForm`, outside `<Form>`, and never on the code step. It matches AC-1a and Build plan task 8. `vitest` (157 tests in features/auth), `tsc --noEmit`, `eslint` and `prettier --check` are all clean. No correctness or security problems found.

## Minor
### 🟡 Link styling is asserted nowhere, `features/auth/components/PortalSwitch.tsx:48`
**Problem**: AC-1a requires the `underline` class on the link (design.md rule for links in running text). No test checks it, and the `link` variant only underlines on hover.
**Why it matters**: A refactor could drop the always-on underline without any test failing. This is also an accessibility rule (a link inside text must not rely on colour alone).
**Suggested fix**: Add one assertion that the link has the `underline` class, or leave it to `/check verify`.

## Nits
- ⚪ `features/auth/components/PortalSwitch.tsx:24`, `portalSwitchHref` is exported only so its tests can reach it. This is fine, but it is the one extra export beyond what the spec names.
- ⚪ `features/auth/components/PortalSwitch.test.tsx:48`, the "decoded next" test pins `+` for a space (`%20` becomes `+`). That is correct for `URLSearchParams`, but the comment says "the form it had in the address bar", which is not quite true (`%20` vs `+`).
- ⚪ `docs/specs/0002-admin-sign-in-totp/index.md`, AC-1a says the `Link` is "Next's default prefetch" and a "push". Nothing tests either, which is acceptable because they are Next defaults.

## Strengths
- The security shape is right. The href is always built from `signInPathFor` of a fixed portal, so a hostile `next` can only ride as an encoded query value. `resolvePostSignInPath` still judges it after sign in, and a test covers `https://`, `//host` and nested `next=`.
- Placement is correct. The link sits outside the form, which a test checks, so submitting can never follow it. It is the next Tab stop after the Sign in button (AC-18).
- It does not leak state. The email, password and remember choice are never in the href, and a test proves it. The switch comes back after "Back to log in" and is absent on the code step. Tests cover both routes, with and without `next`.
- It reuses the existing `buttonVariants` link variant and `cn`, with no new styling primitives. Copy is a fixed per portal map.

## Test coverage
Good. `PortalSwitch.test.tsx` covers copy, targets and `next` encoding (including hostile and empty values). `SignInScreen.test.tsx` covers the wiring of `next` per route. `SignInFlow.test.tsx` covers the form boundary, Tab order, no leaked input, the code step having no switch, and the return from the code step. The only gap is the always-on underline class (Minor above). The doc changes (spec, rationale, verify, scope) are consistent with the code and do not mislead the build.
