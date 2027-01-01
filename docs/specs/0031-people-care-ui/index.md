# 0031 · People & Care (patient management) UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How an organisation registers patients, plans their care, keeps their health
profile and discharges them. No scope row and no spec covers it. The Figma
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:48013`) draws the screens. The
updated section (same file, node `4676:99356`) replaces it from 2026-12-31. The
patient endpoints do not exist yet, so the data and the rules behind each action
are not settled.

## Assumption built on

- People & Care becomes one plain sidebar link to `/patients`, as the Figma
  draws it. The KYC, Users and Supervisors placeholders leave the sidebar. Their
  pages stay at `/kyc`, `/users` and `/supervisors`, still behind
  `CARE_STAFF.read`.
- Tenant portal only. Reading needs `PATIENT_CARE.read`. Every form and action
  needs `PATIENT_CARE.write`. The built in Tenant Admin has both. A custom
  tenant role given them gets in too, as on every other tenant page.
- UI only. Data comes from `features/patients/stubs/`, marked `// STUB:`.
  Changes last until the page reloads.
- Figures are counted from the rows, so they always agree with the list. Ages
  come from the date of birth.
- A patient is Awaiting Assessment, then Care Plan Required once the supervisor
  has assessed them, then Care Active once a care plan is approved, then
  Inactive Care once discharged. The supervisor assesses outside this portal.
- A care plan can only be created after the assessment. It is saved as a draft.
  Approving it makes it read only. Editing an approved plan starts a new draft
  version, and the approved one stays in force until the draft is approved.
- Visit days must match the frequency (one, two or three days). Custom needs at
  least one day. A daily plan asks for no days. The end time must match the
  chosen duration. Custom duration takes any end after the start.
- Times are typed as 24 hour `HH:mm`.
- A medication on a care plan needs a name, dosage, route, frequency and time.
- A patient submission never replaces the clinical record until someone reviews
  it. Using the patient's value records it as clinician authored.
- Removing a diagnosis, medication, allergy or device asks first. No update
  history screen is drawn, so none is built.
- Withdrawing a consent cannot be undone here, and adds an entry to the history.
- Discharge takes a reason, a date that is not in the future and a note, then
  asks again. A patient with a visit in progress cannot be discharged. After it,
  the record is read only and family access is gone.
- Revoking family access asks first (not drawn in the Figma).
- Export patient record downloads a CSV of the patient's own details.
- Taken as slips in the Figma: PT and PC codes for patients (PC is used), 76
  years beside a 1987 birth date, "Content" for Consent, "Requires assistance"
  and "Independent" as allergy severities, "Save Medication" on the allergy
  form, another patient's name on the consent history, mobility checkboxes on
  one frame and radios on the next, and metric counts that do not match the
  rows.
- The patient form also asks for conditions, whether the patient can walk, any
  mobility aids, allergies, a medication list, other medical information and a
  proof of address. The medication list and the medical information may stay
  empty. "No known medical conditions" cannot be chosen with another condition.
- Health answers on the patient form save to the health profile as clinician
  authored. Records that did not change keep their author and date. An allergy
  added there shows "Severity not recorded" until someone sets it.
- The walking answer, the mobility aids, the medical information and the proof
  of address show only on the edit form. No detail screen draws them.
- The proof of address is not really uploaded until the API exists.
- Choosing any personal care need suggests the same six care tasks. Each can be
  unticked. Clearing every need clears the tasks. The version sheet shows the
  tasks too, though the Figma leaves them out.
- A medication on a care plan is picked from a fixed list. A saved row can be
  edited. The Clear and Cancel edit buttons are not drawn in the Figma.
- The Care request tab shows only when the patient has a request. Approving asks
  for no confirmation. Declining needs a reason. Neither changes the patient's
  status, and a care plan still needs the assessment first. The view after a
  decision is not drawn, so it is assumed.
- Editing one condition on the health profile opens the whole set.
- The eMAR is one table of today's medications, with no tabs or filters.
- Also taken as slips in the updated Figma: Home Address drawn twice, mobility
  text on the conditions dialog, "do you require", the discharge placeholder on
  the decline dialog, and draft shown as a warning.
- Sizes and spacing follow the Figma. Colours, badge tones, dates and 24 hour
  times follow `docs/design.md`.
- **API integration (2027-01-01).** The live API now has the patient endpoints,
  so they replace `features/patients/stubs/`. Where the API and the screens
  disagree, Oluwaseun Jayeoba decided:
    - Walking, mobility aids and other medical information have no API field.
      The Add Patient form keeps them and writes them as labelled lines at the
      end of the intake notes. Afterwards they are edited as part of the notes
      text. The proof of address is hidden.
    - Conditions, allergies and medications are sent to the health profile after
      the patient is created. Their dialogs also ask for the severity and the
      dose times. If one fails, the patient stays and the admin is told which
      answers to add again. The Edit Patient form has no health card, because
      the API wants a reason for each change and the Health profile tab asks for
      it.
    - The Care request tab has no endpoint. Its code stays, but it never shows.
    - Care tasks have no API field. They are saved as a labelled line at the end
      of the personal care note.
    - Also assumed while building, not yet decided by anyone: the list filter
      takes one status, because the API does. Visit history has no carer filter,
      because the API has none. The eMAR has one row for each dose. A care plan
      medication name is typed, because there is no medication list. Any active
      carer can be assigned, because the carer list does not say who is trained.
      A visit in progress is found when the discharge is confirmed. A patient
      has at most two family members. Withdrawing a consent also asks who asked
      and how. The last word of a full name is taken as the last name on Edit.

## Code area

- `features/patients/**`, `app/(admin)/patients/**`
- `features/pickers/**` (names for dropdowns), `lib/api/groups.ts`, `lib/csv.ts`
- `mocks/handlers/patients.ts`, `mocks/handlers/pickers.ts`,
  `mocks/fixtures/patients.ts`
- `features/shell/nav.ts` (the People & Care link)
- `features/permissions/routes.ts` (the `/patients` entries)
- `components/form/` (four checkbox columns, an avatar on a one item multi
  select, month and year pickers on the date field, the pills field) and
  `components/patterns/dialogs` (a success tone)
- `features/training/components/courses/UploadField.tsx` and
  `features/training/hooks/useCourseFormController.ts` (the upload field, shared
  with the proof of address)
- `design/contrast-pairs.json` (the chosen pill)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A tenant admin with `PATIENT_CARE.read` sees the patient pages. Nobody
  on the platform portal can.
- AC-2: The list shows three figures and the patients, five to a page, with
  status tabs and filters kept in the URL.
- AC-3: Adding or editing a patient checks every field, saves and confirms with
  a toast. A new patient is Awaiting Assessment.
- AC-4: A patient page shows eight tabs, plus Care request when the patient has
  one, and the open tab is kept in the URL.
- AC-5: A care plan, with its care tasks, can be created, edited, approved and
  versioned, and an older version opens in a side sheet.
- AC-6: Diagnoses, medications, allergies, mobility, cognition and devices can
  be changed from the health profile.
- AC-7: A conflicting patient submission shows a banner and is settled in the
  review sheet.
- AC-8: Visit history lists its records with tabs and filters. eMAR lists each
  medication with its dose, times, who last updated it and today's status.
- AC-9: A family member can be invited and their access revoked.
- AC-10: A granted consent can be withdrawn with a reason.
- AC-11: A patient can be discharged in two steps, and not during a visit.
- AC-12: Without `PATIENT_CARE.write`, no action shows.
- AC-13: With no rows, the Figma empty states show.
- AC-14: An unknown patient shows the not found page.
- AC-15: Health answers on the patient form are checked, saved to the health
  profile, and shown again when the patient is edited.
- AC-16: A pending care request can be approved, or declined with a reason, and
  the decision then shows on the tab.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect people and care` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
