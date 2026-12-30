# 0031 · People & Care (patient management) UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How an organisation registers patients, plans their care, keeps their health
profile and discharges them. No scope row and no spec covers it. The Figma
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:48013`) draws the screens. The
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
- Sizes and spacing follow the Figma. Colours, badge tones, dates and 24 hour
  times follow `docs/design.md`.

## Code area

- `features/patients/**`, `app/(admin)/patients/**`
- `features/shell/nav.ts` (the People & Care link)
- `features/permissions/routes.ts` (the `/patients` entries)
- `components/form/` (four checkbox columns, an avatar on a one item multi
  select, month and year pickers on the date field) and
  `components/patterns/dialogs` (a success tone)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A tenant admin with `PATIENT_CARE.read` sees the patient pages. Nobody
  on the platform portal can.
- AC-2: The list shows three figures and the patients, five to a page, with
  status tabs and filters kept in the URL.
- AC-3: Adding or editing a patient checks every field, saves and confirms with
  a toast. A new patient is Awaiting Assessment.
- AC-4: A patient page shows eight tabs, and the open tab is kept in the URL.
- AC-5: A care plan can be created, edited, approved and versioned, and an older
  version opens in a side sheet.
- AC-6: Diagnoses, medications, allergies, mobility, cognition and devices can
  be changed from the health profile.
- AC-7: A conflicting patient submission shows a banner and is settled in the
  review sheet.
- AC-8: Visit history and eMAR list their records with tabs and filters.
- AC-9: A family member can be invited and their access revoked.
- AC-10: A granted consent can be withdrawn with a reason.
- AC-11: A patient can be discharged in two steps, and not during a visit.
- AC-12: Without `PATIENT_CARE.write`, no action shows.
- AC-13: With no rows, the Figma empty states show.
- AC-14: An unknown patient shows the not found page.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect people and care` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
