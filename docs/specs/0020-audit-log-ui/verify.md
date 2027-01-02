# Verify: Platform Audit Log on the live API · spec 0020 · updated 2027-01-02

_Steps derived from spec 0020 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission). The mock events live in
`mocks/fixtures/audit.ts`, dated up to 28 Dec 2026, so the "Last N days" filters
show fewer rows as time passes._

## UI / manual, on the mock server

- [ ] Open the sidebar → "Audit Logs" opens `/audit` → AC-1
- [ ] Sign in as `auditor@careconnect.test` (no Platform Monitoring), then at
      `/sign-in` as a Tenant Admin → no Audit Logs item, and `/audit` is refused
      → AC-1
- [ ] Compare with Figma `4604:120011` at 1440px → six rows, newest first, "All
      time", "Page 1 of 10", initials for each actor. The search box is ours →
      AC-2
- [ ] Set the computer to another timezone and reload → the first row still
      reads 28 Dec 2026, 16:42 → AC-2
- [ ] Look at the "Admin deactivated" row → "Tunde Bakare" with no ID. The
      tenant rows show theirs, such as (TEN-1011) → AC-2
- [ ] Press Next, then choose an event, an entity, an actor and a date range,
      and search → back to page 1, and the network panel shows one call with
      every input → AC-3
- [ ] Reload → the four filters are still on, the search box is empty, and the
      search text was never in the link → AC-3
- [ ] Set the computer to a timezone behind Lagos, late in its evening, and
      choose Last 7 days → `to` is the day in Lagos → AC-3
- [ ] Press Reset → filters and search clear → AC-3
- [ ] Open AUD-90410 and compare with Figma `4604:119950` → both times, actor
      and role, entity with its ID, IP address, session and browser, the note,
      then before and after. Reload → it is still open → AC-4
- [ ] Close it with Escape → focus returns to that row's View → AC-4
- [ ] Look over the log and a record → no control edits or deletes → AC-5
- [ ] Choose "Plan updated", search "plan" and Export CSV → one
      `/audit-logs/export` call with the same inputs, and a file with 10 rows →
      AC-6
- [ ] Block `/audit-logs/export` and export → an error message, and the button
      works again → AC-6
- [ ] Empty `MOCK_AUDIT_LOG` and compare with Figma `4604:120092` → "No audit
      events yet", with Reset, Previous and Next greyed out → AC-7
- [ ] Search "zzz" → Clear filters brings the rows back → AC-7
- [ ] Open the Actors filter → Nneka Obiora (deactivated) and Tobi Adewale
      (suspended) are there, Ruth Danladi (invited) is not → AC-8
- [ ] Block `/sys/admins/directory` and reload → no Actors filter. Open
      `/audit?audit_actor=b0000000-0000-4000-8000-000000000001` → it shows
      "Unknown actor" and can be cleared → AC-8
- [ ] Block `/audit-logs/filters` and open `/audit?audit_event=PLAN_UPDATED` →
      the log works and the filter reads "Plan updated" → AC-9
- [ ] Leave the tab and come back → one new call. Stay on it → none → AC-10
- [ ] Go offline and come back to the tab → a warning with Retry over the old
      rows. Change a filter → an error with Retry → AC-11
- [ ] Open `/audit?record=nonsense` and one with an unknown UUID → "This audit
      record could not be found" → AC-11
- [ ] Take Platform Monitoring away from your role in a second tab, then come
      back → the refusal replaces everything, and no more calls → AC-12
- [ ] At 1024px → the filters wrap and only the table scrolls sideways → AC-2

## On the live API, with a Super Admin login (needed before release)

- [ ] Open the log, each filter, the search, a record and the export → all
      answer, and the labels read well → AC-2 to AC-6, AC-9
- [ ] Choose an actor who has events → their events show, so a row's `actorId`
      is the directory's `id` (ASSUMED) → AC-8
- [ ] Open the exported file → it is a CSV and holds the filtered rows (ASSUMED)
      → AC-6
- [ ] Make a change just after midnight in Lagos and filter by that day → note
      which timezone `from` and `to` use → AC-3
- [ ] Open a record with an unknown UUID → 404 or 400 (ASSUMED) → AC-11

## Commands

- [ ] `npx vitest run features/audit features/admins features/permissions` → all
      pass → AC-1 to AC-12

## Acceptance-criteria coverage

- AC-1 sidebar and access steps · AC-2 list, timezone, ID and 1024px steps ·
  AC-3 filter, reload and Reset steps · AC-4 record steps · AC-5 read only step
  · AC-6 export steps · AC-7 empty and no results steps · AC-8 actor steps ·
  AC-9 filter values step · AC-10 tab step · AC-11 offline and missing record
  steps · AC-12 removed access step
