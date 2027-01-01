# Verify: People & Care UI · spec 0031 · updated 2027-01-01

_Steps derived from spec 0031 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/sign-in` as
`anyone@careconnect.test` (Tenant Admin). "Mock server" means
`NEXT_PUBLIC_API_REAL` is empty. With `all`, these screens call the real API.
Mock patients reset when the page reloads._

## UI / manual

- [ ] Open People & Care in the sidebar and compare with Figma `4458:48014` at
      1440px → AC-1, AC-2
- [ ] Sign in at `/platform/sign-in` as `platform@careconnect.test` → no People
      & Care link, and `/patients` goes back to the dashboard → AC-1
- [ ] Sign in as `readonly@careconnect.test` and open Uche Okonkwo → no Edit, no
      More actions menu (so no export), and no add, remove, approve, revoke or
      withdraw button on any tab → AC-12, AC-24
- [ ] Press the Inactive Care tab, apply a status filter and go to page 2 of All
      → the rows follow and the choice is in the URL → AC-2
- [ ] Press Add Patient, enter the email `bad` and the NIN `123` → an error
      under each field, and the save button stays grey → AC-3
- [ ] Fill in every field and save → a toast, and the patient is first in the
      list as Awaiting Assessment → AC-3
- [ ] Add a patient with an email another patient has → the error shows beside
      the email field, and nothing you typed is lost → AC-3
- [ ] Edit a patient and save → a toast, and the new details show. The email is
      locked, and there is no health card → AC-3, AC-15
- [ ] Open each of Uche Okonkwo's eight tabs, then reload → the same tab opens →
      AC-4
- [ ] Open Ngozi Nwosu, Care plan, Create Care Plan. Add two medications, remove
      one, and save → a draft version 1 → AC-5
- [ ] Approve that draft → a toast, and the version is Approved → AC-5
- [ ] On Uche Okonkwo's care plan press View version 1 → a read only side sheet
      → AC-5
- [ ] On Uche Okonkwo's Health profile add, update and remove a diagnosis, a
      medication and an allergy → a toast and the new rows each time. The
      dialogs ask for the severity, the dose times and, for a weekly medication,
      the days. Each removal asks for a reason → AC-6, AC-20
- [ ] Update mobility and cognition, then link and remove a device → AC-6
- [ ] Link a device with the ID `BP-0241`, which is in use → the message says
      so, and the dialog stays open with the ID in it → AC-6
- [ ] Press Review conflict, choose a decision, add a note and confirm → the
      banner goes, and the allergy severity follows the choice → AC-7
- [ ] On Visit history use the status tabs → the rows follow. There is no carer
      filter, because the API has none → AC-8
- [ ] Open Uche Okonkwo's eMAR → one row for each dose with its own status, six
      to a page → AC-8
- [ ] On Add Patient choose two conditions, answer No to walking and pick an
      aid, add an allergy and a medication, then save → the Health profile tab
      shows the conditions, the allergy and the medication, and the intake notes
      end with lines for walking and the aid. The form does not ask for a proof
      of address → AC-15
- [ ] Make one health answer fail to save (block its request in the browser's
      network tools) → the patient is added, and a screen lists what did not
      save. Leave asks first. Unblock it and press Try again → the answer saves
      once, with no duplicates → AC-15, AC-23
- [ ] On a new care plan tick Bathing → six care tasks appear ticked. Untick
      Bathing → they go. After saving, the personal care note ends with a line
      listing the tasks → AC-5
- [ ] Open any patient → no Care request tab. It stays hidden until the API has
      it, so only its component tests cover AC-16 → AC-4, AC-16
- [ ] Invite a family member, then revoke their access → a toast each time, and
      the row appears then goes → AC-9
- [ ] Invite family members until there are two → a third is refused → AC-9
- [ ] Withdraw the device consent, saying who asked, how and why → it shows
      Withdrawn, with a new entry in the history → AC-10
- [ ] Discharge Uche Okonkwo: fill in the details, then confirm → Inactive Care,
      the discharge details show, and Edit is gone → AC-11
- [ ] On the real API, discharge a patient whose visit is in progress → after
      you confirm, Active Visit Detected shows and nothing changes → AC-11
- [ ] Open Oluwole Adeyemi's Assessment tab and Ngozi Nwosu's Care plan tab →
      the empty states match Figma `4458:48839` and `4676:102378` → AC-13
- [ ] Open `/patients/nope` → the not found page → AC-14
- [ ] Open the actions menu and press Export patient record → a CSV downloads.
      The discharged patient Grace Eze offers only Export → AC-4, AC-24
- [ ] With the keyboard only, open and close a dialog → focus moves in, stays
      in, and returns to the button
- [ ] At 1024px → tables scroll inside their card; the page does not scroll
      sideways
- [ ] Search the list by name, patient code, email and phone, then add a status
      filter → the rows follow both, and the search text is never in the URL →
      AC-17
- [ ] Remove Ramipril from Uche Okonkwo's Health profile, then press Approve on
      the draft care plan without reloading → the dialog names Ramipril and says
      approving adds it again. Cancel changes nothing → AC-18
- [ ] Open the discharge confirmation and the device consent withdrawal → each
      says what else will stop → AC-19
- [ ] Untick a condition, or choose "No known medical conditions" → a reason is
      needed before you can save. Removing a device only asks you to confirm →
      AC-20
- [ ] Remove an allergy with a reason → Health history shows the event, who,
      when and the reason at the top → AC-21

## Real API

_Needs a Tenant Admin login on the dev server. Nobody has run these yet. They
matter because the API takes plain text for some answers, so the words this app
sends are a guess until the server accepts them (search for `// ASSUMED:`)._

- [ ] Add a patient with a full health card → every answer saves → AC-3, AC-15
- [ ] Save and approve a care plan → the values come back as you chose them →
      AC-5
- [ ] Add a medication for each frequency and route, and update mobility and
      cognition → each one saves and shows its proper label → AC-6
- [ ] Review a patient's own update → both sides of the comparison are filled in
      → AC-7
- [ ] Withdraw a consent with the relationship Self → it saves → AC-10
- [ ] Export a patient record → a file downloads → AC-4
- [ ] Add one medication of each frequency → its doses appear on the eMAR tab
      within the hour → AC-25
- [ ] Approve a second care plan version that keeps the same medications → see
      whether the medication list doubles. The approval warning does not mention
      those, since it expects the new plan to replace the old → AC-18
- [ ] Open the same medication in two windows, save in the first, then the
      second → the second says someone else changed it. Repeat for the patient
      form and a draft care plan → AC-22
- [ ] Remove an allergy with a reason → the reason shows in Health history →
      AC-20, AC-21
- [ ] Note every medication status the server sends → tell the developers which
      ones mean it has ended → AC-18

## Commands

- [ ] `npx vitest run features/patients features/permissions features/shell mocks lib/api`
      → all pass → AC-1 to AC-24
- [ ] `npx tsc --noEmit` and `yarn build` → no errors

## Acceptance-criteria coverage

- AC-1 sidebar and platform steps · AC-2 list steps · AC-3 add and edit steps ·
  AC-4 tabs and export steps · AC-5 care plan steps · AC-6 health profile steps
  · AC-7 conflict step · AC-8 visit history and eMAR step · AC-9 family step ·
  AC-10 consent step · AC-11 discharge steps · AC-12 read only step · AC-13
  empty states step · AC-14 not found step · AC-15 patient form health steps ·
  AC-16 component tests only, the tab is hidden · AC-17 search step · AC-18
  approval steps · AC-19 wording step · AC-20 removal steps · AC-21 history step
  · AC-22 two windows step and component tests · AC-23 retry step · AC-24 export
  and read only steps · AC-25 real API steps
