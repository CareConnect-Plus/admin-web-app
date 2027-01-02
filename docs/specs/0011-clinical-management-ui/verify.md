# Verify: Clinical Management · spec 0011 · updated 2027-01-01

_Steps derived from spec 0011 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in on the tenant
portal as `anyone@careconnect.test` (Tenant Admin) unless a step says otherwise.
Counts are for freshly seeded mock data, so do the steps in order.

## UI / manual

All pages

- [ ] The sidebar shows Clinical Management with Incident logs, EWS/NEWS2,
      eMAR/Medication, Biometrics and Clinical review; `/clinical` opens
      Incident logs → AC-1
- [ ] Sign in as `finance@careconnect.test`, then on the platform portal as
      `platform@careconnect.test` → no Clinical Management, and
      `/clinical/incidents` does not open → AC-1
- [ ] Sign in as `readonly@careconnect.test` → every page opens, with no Mark as
      Under Review, Sign Off, Save, Threshold Settings, Schedule Review, Link
      Device or Unlink → AC-4
- [ ] Open `/clinical/incidents/60000000-0000-4000-8000-000000099999` → "Page
      not found" → AC-3

Incidents

- [ ] On `/clinical/incidents` → figures read 7, 4, 1 and 2; the banner counts 2
      incidents over 48 hours; six cards, and one more on page 2 → AC-2, AC-6
- [ ] Pick Open, filter by High severity, then search "amina" → only INC-00128;
      the URL holds the tab and severity, never the search → AC-2, AC-6
- [ ] Filter by a date range that leaves out today → INC-00128 goes → AC-6
- [ ] Search "zzzz" → a no match message, and clearing it brings every card back
      → AC-3
- [ ] Open INC-00128 → what was reported, action taken, NEWS2 score 3, "Not
      flagged", history, and the photo by name and size with "Attachments cannot
      be opened here yet." INC-00127 shows SG-00042 → AC-7
- [ ] On INC-00128 type a short note, then Mark as Under Review → the status
      changes and the note stays → AC-8
- [ ] Sign off with the short note → "Write at least 20 characters"; with a
      longer one → Resolved, with who signed and when. The form said that the
      note goes to the carer → AC-8

eMAR

- [ ] On `/clinical/emar` → figures read 5, 1, 1 and 2; six rows, each with its
      scheduled date; tabs All, Administered, Missed, Pending, Blocked → AC-9
- [ ] Press Review blocked doses in the banner → the Blocked tab with three
      rows, and a line saying it can include decided doses → AC-10
- [ ] Watch the Network tab → the list and figures load again every 60 seconds;
      they stop while another browser tab is in front → AC-10
- [ ] Go offline in DevTools for over a minute → the rows stay, with "This page
      could not refresh" and when it was last updated → AC-3, AC-10
- [ ] Open Amina Okafor's Warfarin dose → neither choice is picked; Save
      decision with a short note → both fields show an error → AC-11
- [ ] Choose Approve with a full note → a dialog names Warfarin, Amina Okafor
      and the warning; Cancel → nothing is saved → AC-12
- [ ] Approve it for good → "Approved by a clinician", your note and the time →
      AC-12
- [ ] Open the blocked dose with no patient or medication → Approve cannot be
      picked; Withhold saves with no dialog → AC-12
- [ ] Open Musa Ibrahim's missed Metformin dose → save two follow up notes of 10
      or more characters → both show in the history, and no "open" or "closed"
      label shows → AC-13

EWS/NEWS2

- [ ] On `/clinical/ews` → the pending sign off banner, hints that say 24 hours,
      four figures, status tabs and search → AC-14
- [ ] Open Amina Okafor → score 7, trend 3, 5, 7, seven score parts, and ten
      history rows then four → AC-15
- [ ] Open Musa Ibrahim → "Scored from 5 of 7 readings, so it may be too low",
      and "5 of 7" in the history → AC-15
- [ ] Open Threshold Settings → it says that the values apply to every patient,
      that saving is the clinical sign off, "Not saved yet.", and that Red Zone
      alerts keep their own rule → AC-16
- [ ] Enter 21 and 169 → an error on each; put back 7 and 24 and save → the
      banner goes → AC-14, AC-16
- [ ] Open it again → who saved last, and Save waits for a change → AC-16

Clinical review

- [ ] On `/clinical/reviews` → four cards; Upcoming shows two; the Monthly
      filter then leaves one → AC-17
- [ ] Press Schedule Review, choose Uche Okonkwo and Monthly → the due date is
      one month from today, past days cannot be picked; choose 2-week → the date
      follows; save → a fifth card → AC-18
- [ ] Schedule Monthly for Amina Okafor → refused, and the message names the
      open monthly review → AC-18
- [ ] Open Amina Okafor's review → there is no "Mark as complete" checkbox;
      complete it with a note of 20 or more characters → the message gives the
      next due date, and the settings can no longer be changed → AC-19, AC-20
- [ ] Open Oluwole Adeyemi's review → 45 overdue days; change only the notes and
      save → it saves; change 45 to 46 → an error. The cycle is read only →
      AC-20

Biometrics

- [ ] On `/clinical/biometrics` → "No patient selected"; choose Amina Okafor →
      her consent, and "Linked devices (2)" → AC-21
- [ ] Link Device → five types; enter 721 hours → an error; enter a new ID and
      24 hours → "Linked devices (3)" → AC-22
- [ ] Link another with the ID BP-0241 → "already linked to a patient" → AC-22
- [ ] Open Amina's blood pressure monitor → state, battery, last reading, alerts
      and history; change the inactivity limit and save → a toast → AC-23
- [ ] Unlink it → back to Amina, the device last with an Unlinked badge, and the
      count one lower; open it → no limit field and no Unlink → AC-21, AC-23

## Live API, with a tenant login

Needed before release. Use test records: notes reach the carer.

- [ ] Open all five pages and one record of each kind → real data, no words
      shown as "Not recorded" that the record does hold → AC-1 to AC-3, AC-7,
      AC-9, AC-14, AC-15, AC-17, AC-21, AC-23
- [ ] Try every save once and note anything the server refuses, such as a note
      length or a number of days → AC-8, AC-11 to AC-13, AC-16, AC-18 to AC-20,
      AC-22, AC-23
- [ ] Sign in as the built in Clinical Manager → Sign Off Incident shows → AC-4
- [ ] Open one blocked dose in two browsers as two people. Withhold it in one,
      then approve it in the other → nothing is sent, and the page shows who
      withheld it → AC-5
- [ ] Do the same with a review's settings, the thresholds and an inactivity
      limit → the second save asks first → AC-24

## Commands

- [ ] `yarn test features/clinical` → passes → AC-2 to AC-24
- [ ] `yarn test features/permissions/routes.test.ts` → passes → AC-1
- [ ] `npx vitest run --exclude ".claude/**" --exclude "**/node_modules/**"` →
      passes (plain `yarn test` can also collect old copies in
      `.claude/worktrees`)
- [ ] `npx tsc --noEmit` → no errors
- [ ] `npx eslint . --ignore-pattern ".claude/**"` → no errors (plain
      `yarn lint` also reads `.claude/worktrees`)
- [ ] `yarn build` → production build succeeds

## Acceptance criteria coverage

AC-1 to AC-4 by the steps for all pages and each list · AC-5 and AC-24 by
`features/clinical` tests and the two browser live steps, because one mock
browser has no colleague · AC-6 to AC-8 Incidents · AC-9 to AC-13 eMAR · AC-14
to AC-16 EWS/NEWS2 · AC-17 to AC-20 Clinical review · AC-21 to AC-23 Biometrics
