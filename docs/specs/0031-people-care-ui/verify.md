# Verify: People & Care UI · spec 0031 · updated 2026-12-31

_Steps derived from spec 0031 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/sign-in` as
`anyone@careconnect.test` (Tenant Admin). The patients are stubs, so a page
reload resets them._

## UI / manual

- [ ] Open People & Care in the sidebar and compare with Figma `4458:48014` at
      1440px → AC-1, AC-2
- [ ] Sign in at `/platform/sign-in` as `platform@careconnect.test` → no People
      & Care link, and `/patients` goes back to the dashboard → AC-1
- [ ] Sign in as `readonly@careconnect.test` and open Uche Okonkwo → no Edit, no
      menu, and no add, remove, approve, revoke or withdraw button on any tab →
      AC-12
- [ ] Press the Inactive Care tab, apply a status filter and go to page 2 of All
      → the rows follow and the choice is in the URL → AC-2
- [ ] Press Add Patient, enter the email `bad` and the NIN `123` → an error
      under each field, and the save button stays grey → AC-3
- [ ] Fill in every field and save → a toast, and the patient is first in the
      list as Awaiting Assessment → AC-3
- [ ] Edit a patient and save → a toast, and the new details show → AC-3
- [ ] Open each of Uche Okonkwo's eight tabs, then reload → the same tab opens →
      AC-4
- [ ] Open Ngozi Nwosu, Care plan, Create Care Plan. Add two medications, remove
      one, and save → a draft version 1 → AC-5
- [ ] Approve that draft → a toast, and the version is Approved → AC-5
- [ ] On Uche Okonkwo's care plan press View version 1 → a read only side sheet
      → AC-5
- [ ] On Uche Okonkwo's Health profile add, update and remove a diagnosis, a
      medication and an allergy → a toast and the new rows each time → AC-6
- [ ] Update mobility and cognition, then link and remove a device → AC-6
- [ ] Press Review conflict, choose a decision, add a note and confirm → the
      banner goes, and the allergy severity follows the choice → AC-7
- [ ] On Visit history use the status tabs and the carer filter → the rows
      follow → AC-8
- [ ] Open Uche Okonkwo's eMAR → four medications with today's status, matching
      Figma `4676:101718` → AC-8
- [ ] On Add Patient choose two conditions, answer No to walking and pick an
      aid, add an allergy and a medication, upload a bill and save → the Health
      profile tab shows the conditions, the allergy as "Severity not recorded"
      and the medication → AC-15
- [ ] Edit that patient → the same health answers are filled in → AC-15
- [ ] On a new care plan tick Bathing → six care tasks appear ticked. Untick
      Bathing → they go → AC-5
- [ ] Open Oluwole Adeyemi's Care request tab and approve → a toast, and the
      decision shows → AC-16
- [ ] Open Ngozi Nwosu's Care request tab and decline with a reason → a toast,
      and the reason shows → AC-16
- [ ] Open Uche Okonkwo → no Care request tab → AC-4
- [ ] Invite a family member, then revoke their access → a toast each time, and
      the row appears then goes → AC-9
- [ ] Withdraw the device consent with a reason → it shows Withdrawn, with a new
      entry in the history → AC-10
- [ ] Discharge Uche Okonkwo: fill in the details, then confirm → Inactive Care,
      the discharge details show, and Edit is gone → AC-11
- [ ] Try to discharge Oluwole Adeyemi → Active Visit Detected → AC-11
- [ ] Open Oluwole Adeyemi's Assessment tab and Ngozi Nwosu's Care plan tab →
      the empty states match Figma `4458:48839` and `4676:102378` → AC-13
- [ ] Open `/patients/nope` → the not found page → AC-14
- [ ] Open the actions menu and press Export patient record → a CSV downloads
- [ ] With the keyboard only, open and close a dialog → focus moves in, stays
      in, and returns to the button
- [ ] At 1024px → tables scroll inside their card; the page does not scroll
      sideways

## Commands

- [ ] `npx vitest run features/patients features/permissions features/shell` →
      all pass → AC-1 to AC-16
- [ ] `npx tsc --noEmit` and `yarn build` → no errors

## Acceptance-criteria coverage

- AC-1 sidebar and platform steps · AC-2 list steps · AC-3 add and edit steps ·
  AC-4 tabs step · AC-5 care plan steps · AC-6 health profile steps · AC-7
  conflict step · AC-8 visit history and eMAR step · AC-9 family step · AC-10
  consent step · AC-11 discharge steps · AC-12 read only step · AC-13 empty
  states step · AC-14 not found step · AC-15 patient form health steps · AC-16
  care request steps
