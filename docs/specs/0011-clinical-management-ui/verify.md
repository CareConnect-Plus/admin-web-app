# Verify: clinical management UI · spec 0011 · updated 2026-12-26

_Steps derived from the requirement seeds in spec 0011 (still `Assumed`). The
seeds have no AC numbers yet, so R1 to R6 follow their order in the spec's
Requirements list: R1 list pages, R2 incident detail, R3 EWS/NEWS2 detail, R4
eMAR detail, R5 Biometrics, R6 Clinical review. `/check verify` runs these;
`/test` locks the durable ones. Every figure comes from the stubs in
`features/clinical/stubs/`, so a step that adds a record lasts only until you
reload._

## Setup

- [ ] Run the app in all mock mode (`NEXT_PUBLIC_API_REAL` empty) and sign in on
      the tenant portal with a non fixture email (for example
      `anyone@careconnect.test`) and OTP `123456`, so you have the built in
      Tenant Admin with `CLINICAL_MANAGEMENT.read` and `.write`

## UI / manual

- [ ] Click Clinical Management in the sidebar → it opens into Incident logs,
      EWS/NEWS2, eMAR/Medication, Biometrics and Clinical review; Intake and
      eMAR are no longer top level links → R1
- [ ] Open `/clinical` → you land on `/clinical/incidents` → R1
- [ ] Open each of the five pages at a desktop width → the four summary cards
      sit in one row, the status tabs filter the list, and Previous and Next
      page through it → R1
- [ ] Open `/clinical/emar` → the red banner reads "1 interaction awaiting
      clinician acknowledgement" and "Review interaction" opens `emar-0120` →
      R1, R4
- [ ] Open an open incident (`INC-00128`) → type a note, tick "Mark as Under
      Review" → a toast shows, the status and audit history change, and your
      typed note is still there → R2
- [ ] On the same incident, submit with an empty note, then with fewer than 20
      characters → the field shows an error each time and nothing is signed off
      → R2
- [ ] Sign it off with a note of 20 or more characters → the success toast shows
      and the page changes to the resolved state with the signer named → R2
- [ ] Open an under review incident (`INC-00125`) and a resolved one
      (`INC-00123`) → each shows its Figma state → R2
- [ ] Open `/clinical/ews/pc-127` → the latest score, the three bar trend, the
      score history and the score components show; the components add up to the
      total, and "24 breaths/min" stays on one line → R3
- [ ] Open `emar-0123` (administered), `emar-0124` (missed), `emar-0120`
      (blocked) and `emar-0119` (pending) → each shows its Figma state → R4
- [ ] On `emar-0120`, acknowledge the interaction with an empty note, then with
      a valid one → an error first, then a toast and the acknowledged state → R4
- [ ] Open `/clinical/biometrics` with no patient → the "No patient selected"
      state shows and Link Device explains that you need to choose a patient
      first → R5
- [ ] Choose Ngozi Nwosu → the URL gains `?patient=pc-124`, the consent badge
      reads Granted, and the linked devices table fills → R5
- [ ] Click Link Device, open the Device Type dropdown inside the dialog → the
      options list opens above the dialog and you can click Pulse Oximeter → R5
- [ ] Enter `PO-32190` and submit → the field says the ID belongs to an
      unsupported device; change it to `OX-55120` → the button shows a spinner,
      the dialog closes, and the device is added to the top of the table → R5
- [ ] Choose Oluwole Adeyemi (`pc-127`) → the consent badge reads Withdrawn and
      the device history records the withdrawal → R5
- [ ] Open `/clinical/biometrics/OX-73042` → the inactivity warning, device
      details, patient association and history show; Save threshold stays muted
      with "No changes yet" until you change the hours → R5
- [ ] Enter 0 and then 169 hours → each shows an error; enter a valid value and
      save → a toast shows → R5
- [ ] Click Unlink device → the confirm dialog shows; Cancel closes it, Unlink
      shows a toast and takes you back to the device list → R5
- [ ] Open `/clinical/reviews` → the schedule cards show their status badges →
      R6
- [ ] Click Schedule Review and submit empty → Patient, Review Cycle and Overdue
      Alert Threshold each show an error; open the Patient dropdown → it opens
      above the dialog → R6
- [ ] Open `rev-124` (upcoming), `rev-122` (due soon), `rev-123` (overdue) and
      `rev-121` (completed) → each shows its Figma state; the overdue one shows
      the red banner → R6
- [ ] On `rev-123`, tick "Mark as complete" and save a note under 20 characters
      → the field asks for at least 20; save it with 20 or more → a toast and
      the completed state → R6
- [ ] Sign in as a role with `CLINICAL_MANAGEMENT.read` but no `.write` → every
      page opens, but write buttons (Link Device, Schedule Review, sign off,
      acknowledge, save, unlink) are hidden, never greyed → R1
- [ ] Sign in as a role without `CLINICAL_MANAGEMENT.read` and open
      `/clinical/incidents` → the guard sends you home and the sidebar has no
      Clinical Management group → R1

## Commands

- [ ] `npx vitest run --exclude ".claude/**" --exclude "**/node_modules/**"` →
      98 files and 1184 tests pass (plain `yarn test` also collects
      `.claude/worktrees` and `node_modules`, whose failures are unrelated)
- [ ] `npx tsc --noEmit -p .` → no errors
- [ ] `yarn lint` → no errors
- [ ] `yarn build` → production build succeeds
- [ ] `yarn test features/permissions/routes.test.ts` → every `/clinical` page
      needs `CLINICAL_MANAGEMENT.read`, is denied to a reader without it, and is
      denied on the platform portal → R1

## Requirement coverage

- R1 covered by the sidebar, list page and permission steps and `routes.test.ts`
  · R2 covered by the incident steps · R3 covered by the EWS detail step · R4
  covered by the eMAR steps · R5 covered by the Biometrics and device steps · R6
  covered by the Clinical review steps · Seed 7 (reconcile scope features 18
  to 24) is a scope task, not a verify step
