# Verify: Platform monitoring UI · spec 0024 · updated 2026-12-30

_Steps derived from spec 0024 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The figures are stubs._

## UI / manual

- [ ] Open Platform Monitoring in the sidebar and compare with Figma
      `4604:120868` at 1440px → AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
- [ ] Sign in at `/sign-in` as a Tenant Admin and open `/monitoring` → refused →
      AC-1
- [ ] Sign in as `access@careconnect.test` (reads only) → the page opens with no
      Configure Threshold and no Retry failed → AC-10
- [ ] Hover the line and a bar → the time and its value → AC-11
- [ ] Press Retry failed → BLE Sync Worker has 0 failed, 54 pending and is
      Healthy, and the button is grey with "No failed jobs" → AC-7
- [ ] Press Configure Threshold → the saved limits, and a grey save button until
      something changes → AC-8
- [ ] Clear a limit, or enter 101% → an error under the field → AC-8
- [ ] Set the response time to 500 and save → the line turns teal and the
      threshold moves → AC-3, AC-8
- [ ] Pass `initialHealth={HEALTHY_STUB}` to `PlatformHealthScreen` and compare
      with Figma `4604:121128` → AC-3, AC-4, AC-5
- [ ] Pass `initialHealth={NOT_SET_UP_STUB}` and compare with `4604:121388`;
      fill in the dialog and save → the dashboard → AC-8, AC-9
- [ ] Pass `initialHealth={null}` and compare with `4604:121414`; press Retry
      now → the dashboard → AC-9
- [ ] At 1024px → panels stack and the queue table scrolls inside its card; the
      page does not scroll sideways → AC-2

## Commands

- [ ] `npx vitest run features/monitoring features/permissions lib/format.test.ts`
      → all pass → AC-1 to AC-11

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 to AC-6 Figma steps · AC-7 retry step ·
  AC-8 dialog steps · AC-9 setup and feed steps · AC-10 read only step · AC-11
  hover step
