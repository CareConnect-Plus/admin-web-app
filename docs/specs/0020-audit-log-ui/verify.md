# Verify: Audit log UI · spec 0020 · updated 2026-12-30

_Steps derived from spec 0020 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The rows are stubs dated up
to 28 Dec 2026, so the "Last N days" filters show fewer rows as time passes._

## UI / manual

- [ ] Open the sidebar → "Audit Logs" sits after Platform Monitoring and opens
      `/audit` → AC-1
- [ ] Sign in as `auditor@careconnect.test` (no Platform Monitoring) → no Audit
      Logs item, and opening `/audit` is refused → AC-1
- [ ] Sign in at `/sign-in` as a Tenant Admin (any other `@careconnect.test`
      email) → no Audit Logs item, and opening `/audit` is refused → AC-1
- [ ] Compare with Figma `4604:120011` at 1440px → six rows, newest first, with
      time, event type, actor, entity and IP address, and "Page 1 of 10" → AC-2
- [ ] Set the computer to another timezone and reload → the first row still
      reads 28 Dec 2026, 16:42 (Lagos time) → AC-2
- [ ] Press Next, then choose Affected Entity "Tenant" and Actor "Chinedu Eze" →
      back to page 1 of 4, and every row matches both → AC-3
- [ ] Reload the page → the filters are still on → AC-3
- [ ] Choose Date Range "Custom range" and pick 28 Dec 2026 twice → only the two
      events of that day → AC-3
- [ ] Press Reset → all four filters clear and "Page 1 of 10" returns → AC-3
- [ ] Press View on AUD-90412 and compare with Figma `4604:119950` → 15:42 UTC
      and 16:42 Lagos time, actor and role, entity, IP address, session and
      browser, then two changed fields with before and after → AC-4
- [ ] Open AUD-90411 → `plan_code` reads "Unchanged"; open AUD-90407 → Before
      shows a dash → AC-4
- [ ] Close the record with Escape → focus returns to that row's View → AC-4
- [ ] Look over the log and an open record → no control edits or deletes → AC-5
- [ ] Filter by "Plan updated", then Export CSV → a file with those 10 rows
      only, from every page → AC-6
- [ ] Pick a custom range with no events → "No results match these filters", and
      Clear filters brings the rows back → AC-7
- [ ] Pass `records={[]}` to `AuditLogScreen` and compare with Figma
      `4604:120092` → "No audit events yet", with Reset, Previous and Next
      greyed out → AC-7
- [ ] At 1024px → the filters wrap and the table scrolls inside its card, the
      page does not scroll sideways → AC-2

## Commands

- [ ] `npx vitest run features/audit features/permissions features/shell` → all
      pass → AC-1 to AC-7

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 list, timezone and 1024px steps · AC-3
  filter steps · AC-4 record steps · AC-5 read only step · AC-6 export step ·
  AC-7 empty and no results steps
