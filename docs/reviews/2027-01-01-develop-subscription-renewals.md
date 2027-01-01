# Review, develop, 2027-01-01

**Reviewed by**: claude-sonnet-5-6 (author on opus) **Scope**: 19 files,
uncommitted (against `HEAD` 0370b06) **Verdict**: Changes requested

## Summary

The change replaces the `/renewals` stub data with the list and summary reads,
adds a `renewals` mock group, and lets the tab row scroll on phones. The wiring
matches `openapi.json` and follows the API layer conventions. The claim checks
out, and 432 related tests, `tsc`, ESLint and Prettier pass. Two things need
work: the new tab scrolling cuts off the keyboard focus outline, and several new
failure branches have no test that would catch a break.

## Major

### 🟠 The tab focus outline is cut off, `features/renewals/components/RenewalsPanel.tsx:59`

**Problem**: The new `overflow-x-auto` and `overflow-y-hidden` make the tab list
clip its children. The tabs use `focus-ring`, which draws 2px outside the tab
(offset 2px). The tabs are also 36px tall inside a 34px inner box. The top and
bottom of the outline are cut off at every screen width, not only on phones.
Only two side bars remain on a middle tab. The first and last tabs should keep
just one bar (inferred from the same geometry, not seen). **Why it matters**:
Keyboard users get a weak and odd focus mark on desktop and phone.
`docs/design.md` (Focus, line 230) says containers that clip must use
`focus-ring-inset`. **Confirmed**: Run in a mock copy of the app at 1280px and
375px, with a screenshot of a focused tab. **Suggested fix**: Give the triggers
an inset outline. Make it sit far enough inside to clear the 1px the tab sticks
out above and below, or drop the `-my-px`. Limiting the scroll classes to small
screens would fix desktop only.

### 🟠 New failure and guard branches are untested, `features/renewals/components/RenewalsScreen.tsx:41`

**Problem**: I broke each of these in a copy of the app, and all 30 renewals
screen tests still passed:

1. `RenewalFigures` shows the error panel on any error, so a failed refresh
   drops the figures (`RenewalsScreen.tsx:41`).
2. `RenewalFigures` ignores a 403 once figures are cached, so revoked access
   keeps showing them (same line).
3. The `!query.isPlaceholderData` guard on the empty state is removed
   (`RenewalsPanel.tsx:201`).
4. The summary loses `staleTime: 0`, so reopening the page shows old figures
   (`renewalsQueries.ts:25`).

**Why it matters**: The first two are error and access handling. The spec says
both reads are asked again on each visit, but only the list is tested for that.
**Suggested fix**: Add tests for a failed summary refresh, a 403 on a later
summary read, clearing a search that matched nothing when no cached page exists,
and changed figures after leaving and coming back.

## Nits

- ⚪ `features/announcements/stubs/announcements.ts:27`, the five new stub rows
  have no `// STUB:` line marks. The block comment above covers them only
  loosely, and the AGENTS.md rule asks for each stubbed line. The names are now
  a second copy of the mock tenants.
- ⚪ `features/renewals/components/RenewalsScreen.test.tsx:123`,
  `server.events.removeAllListeners()` is the last line of the test, so a failed
  assertion leaves the listener attached. Move it to `afterEach`.
- ⚪ `mocks/handlers/renewals.ts:49`, the card rules are guesses (Expired plus
  Suspended, Deactivated counted nowhere). Mark them `// ASSUMED:` like
  `IN_TAB`.

## Strengths

- Calls, keys and options sit where the conventions put them. The abort signal
  is passed through, and the domain types come from the schema with a key
  equality test.
- A failed background refresh keeps the rows, a 403 replaces them, and the "no
  renewals" state is kept apart from "no search results".
- The mock group checks portal and permission, reads the shared store, and a
  test proves a recorded payment moves a tenant out of Overdue.
- On a phone the page does not scroll sideways, and a deep link to
  `?tab=expiring-soon` brings the selected tab into view (checked at 375px).

## Test coverage

Good coverage of the happy paths, tab parameters, paging, page clamping, search,
missing values, empty state, list failure and retry, access refusal and badge
tones. The gaps are the four branches above. I did not run the whole suite or
`yarn build`. I did not call the real backend, so the tab meanings and what
search matches remain assumed, as the spec says.
