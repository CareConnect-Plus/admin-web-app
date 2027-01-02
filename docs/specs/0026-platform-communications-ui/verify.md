# Verify: Platform communications · spec 0026 · updated 2027-01-02

_Steps derived from spec 0026 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in on the platform
portal as `platform@careconnect.test` unless a step says otherwise. Reloading
the tab starts the mock data again. To lose an answer, set the browser to
offline just before the last press, then back online.

## UI / manual

Announcements

- [ ] Open Communications in the sidebar → both areas open. Sign in on the
      tenant portal → neither is there → AC-1
- [ ] Open `/announcements/nope` and `/notification-templates/edit/nope` → the
      not found page → AC-1
- [ ] On `/announcements` → figures 6, 3 and 2. Each tab shows its own status,
      and a cancelled one shows under All only → AC-2
- [ ] Filter by Email and by a date range that ends on 28 Dec 2026 → both end
      days count, in Lagos time → AC-2
- [ ] Compose, choose Schedule for Later and press the button → each missing
      value is explained. Save a draft with only a title → saved → AC-3
- [ ] Schedule for 09:30 with the computer set to another time zone → the page
      shows 09:30 → AC-3
- [ ] Compose to Enterprise and Professional by email, press Send Now → the
      question names both plans and "email". Press Escape → everything typed is
      kept → AC-6
- [ ] Do the same for one tenant, then for three → its name, then "3 chosen
      tenants" → AC-6
- [ ] Edit an announcement whose tenants cannot be read (an admin without
      `TENANT_MANAGEMENT.read`) and press Send Now → the question gives a count
      and still sends → AC-6
- [ ] Schedule or save a draft → no question → AC-6
- [ ] Lose the answer to a new announcement, close the form, go to another page
      and come back, compose again → the newest 100 are read before the save →
      AC-7
- [ ] As above, with the lost one in the list → the question names its reference
      and status. Close the form sends nothing, Escape keeps the form, Go on
      anyway sends → AC-7
- [ ] Make that read fail → "Nothing was saved", and no POST goes out → AC-7
- [ ] Answer 500 to Schedule Announcement → "We could not confirm this was
      saved." → AC-7
- [ ] Open a sent announcement → Organisations reached and Admins reached.
      ANN-104 shows dashes, ANN-103 shows 0 admins → AC-4
- [ ] Open a scheduled one → no reach figures. Edit and Cancel are there, and
      Cancel asks first. Save it as a draft → it leaves the schedule → AC-4,
      AC-5
- [ ] Choose Specific Tenants → Bright Care (deactivated) is not offered. An
      announcement that already has it shows "Bright Care (Deactivated)" → AC-8
- [ ] Archive a plan, then choose Specific Plans → "(Archived)" follows its name
      → AC-8

Notification templates

- [ ] On `/notification-templates` → four cards, a tab for each type, and a
      filter by date updated → AC-9
- [ ] With the switch off → no "In use" badge anywhere → AC-10
- [ ] Set `NEWEST_IS_LAST_UPDATED` to true in
      `features/notification-templates/types.ts` → a badge on the one updated
      last for each type, none on a tie, and the note on its edit form → AC-10,
      AC-12
- [ ] Change the Suspension template's type to Rate change → "Suspension emails
      will stop". Cancel keeps the form. Save anyway → the notice names
      Suspension, and its link opens the form with that type → AC-11, AC-13
- [ ] Open `/notification-templates/new?type=NOPE` → no type is chosen → AC-11
- [ ] Create a second Invitation → the form warns, and saving asks → AC-12,
      AC-13
- [ ] Make reading the templates fail just before a save → nothing is saved →
      AC-13
- [ ] Lose the answer to a new template that was saved, press Create again → it
      counts as saved, with one POST → AC-13
- [ ] Use `{{first_name}}` → refused. The plus button puts a field at the cursor
      → AC-14
- [ ] Preview a saved template, then unsaved text → the API's values, then
      "Bright Care" and "31 January 2027" → AC-15

Both

- [ ] Change a record in another tab with the form open, then save → Reload or
      Save anyway. If it was sent meanwhile → only Reload → AC-16
- [ ] Sign in with only `SYSTEM_CONFIGURATION.read` → no write control, the
      create and edit pages do not open, and the notice has no link → AC-11,
      AC-17
- [ ] Look at loading, failed, denied and empty on both areas → AC-18

Live API, with a Super Admin login and a test tenant only

- [ ] Draft, schedule, cancel and send one announcement → each works, and the
      reach figures are right → AC-1 to AC-8
- [ ] Check that the list comes newest first → AC-7
- [ ] Create, edit and preview a template, then see which one the next email
      uses → AC-9 to AC-15

## Commands

- [ ] `npx vitest run features/announcements features/notification-templates` →
      all pass → AC-2 to AC-18
- [ ] `npx tsc --noEmit` → no errors

## Acceptance-criteria coverage

Every criterion, AC-1 to AC-18, has at least one manual step above.
