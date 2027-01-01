# 0031. People & Care, patient management for tenant admins

**Date**: 2027-01-01 **Status**: In Progress

## Summary

Tenant admins register patients, follow their care and discharge them from one
area called People & Care. The screens are built and connected to the real API.
This spec confirms how they work and adds eight safeguards, such as a warning
before a medication is given twice and a retry when an allergy does not save.
Nobody has tried the screens on the live API yet, so that test comes first.

## Requirements

**User stories**:

- As a tenant admin, I want to register a patient and plan their care, so that
  carers know what to do.
- As a tenant admin, I want to find a patient quickly and trust what their
  record says.
- As a tenant admin, I want a warning before I do something that harms a patient
  or cannot be undone.
- As an admin who may only view patients, I want to read a record without
  controls I cannot use.

**Acceptance criteria** (AC-1 to AC-16 are built, apart from AC-16, which is
hidden; AC-17 to AC-25 are new):

- **AC-1**: A tenant admin with `PATIENT_CARE.read` sees the patient pages.
  Nobody on the platform portal can.
- **AC-2**: The list shows three figures and the patients, five to a page, with
  status tabs and one status filter kept in the URL.
- **AC-3**: Adding or editing a patient checks every field, saves and confirms
  with a toast. A new patient is Awaiting Assessment. The email cannot change
  after that.
- **AC-4**: A patient page shows eight tabs, and the open tab is kept in the
  URL.
- **AC-5**: A care plan, with its care tasks, can be created, edited, approved
  and versioned, and an older version opens in a side sheet.
- **AC-6**: Conditions, medications, allergies, mobility, cognition and devices
  can be changed from the health profile.
- **AC-7**: A conflicting patient submission shows a banner and is settled in
  the review sheet.
- **AC-8**: Visit history lists its records with status tabs. The eMAR (the
  record of medication given) lists one row for each dose with its own status,
  six to a page.
- **AC-9**: A family member can be invited and their access revoked. A patient
  has at most two.
- **AC-10**: A granted consent can be withdrawn, with who asked, how and why.
- **AC-11**: A patient can be discharged in two steps, and not during a visit.
- **AC-12**: Without `PATIENT_CARE.write`, no action shows.
- **AC-13**: With no rows, the Figma empty states show.
- **AC-14**: An unknown patient shows the not found page.
- **AC-15**: Health answers on the Add Patient form are checked and saved to the
  health profile. Edit has no health card.
- **AC-16**: A pending care request can be approved, or declined with a reason.
  _Waiting on the backend: the tab stays hidden until an endpoint exists._
- **AC-17**: The list can be searched by name, patient code, email or phone,
  together with the status tab or filter. The search text never enters the URL.
- **AC-18**: Approving a care plan first names any medication on it that the
  patient already takes outside the plan it replaces, and any that was removed
  from the health profile and would come back. The admin can still go ahead.
  They never approve a draft that changed after they opened it.
- **AC-19**: The discharge dialog says it cancels upcoming visits, ends the care
  plan and medications, removes family access and cannot be undone. The device
  consent dialog says it unlinks the patient's devices.
- **AC-20**: Removing a condition, medication or allergy needs a reason,
  including when conditions are unticked or replaced by "No known medical
  conditions". Removing a device only asks for confirmation.
- **AC-21**: The Health profile tab shows a read only history: the event, who,
  when and the note, as the API sends them.
- **AC-22**: Saving a patient, a care plan, a medication, an allergy, mobility
  or cognition never silently overwrites a change someone else saved after the
  form opened.
- **AC-23**: When some health answers do not save after a patient is added, the
  admin stays on a screen that lists them with Try again. A retry never adds the
  same answer twice.
- **AC-24**: Export shows only with `PATIENT_CARE.write`, and still shows for a
  discharged patient.
- **AC-25**: Every medication and visit frequency, route, mobility and cognition
  word the portal sends is accepted by the live API, and each scheduled
  medication creates its doses.

## Decision

**Chosen option**: Option 2, keep what is built and add the safeguards.

Keep the connected screens as they are, add AC-17 to AC-24 in small slices, and
prove the guessed words on the live API before release.

**Implementation skills**: `tanstack-query` · `msw`

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns all data. This portal has no database, so
there is no migration. Types come from `lib/api/openapi.json` through
`features/patients/types.ts`.

| Entity                          | Belongs to   | How many                       | Notes                                                   |
| ------------------------------- | ------------ | ------------------------------ | ------------------------------------------------------- |
| Patient                         | Organisation | many                           | One full name when read, first and last name when saved |
| Assessment                      | Patient      | many, newest shown             | Recorded by the supervisor outside this portal          |
| Care plan version               | Patient      | many, one draft and one active | Has `updatedAt`                                         |
| Condition, medication, allergy  | Patient      | many                           | Written by a clinician or the patient                   |
| Mobility and cognition          | Patient      | one                            | Saved together with one shared reason                   |
| Patient update                  | Patient      | many                           | Waits for a review                                      |
| Device                          | Patient      | many                           | One patient at a time                                   |
| Visit, dose                     | Patient      | many                           | Read only here                                          |
| Family member                   | Patient      | at most two                    |                                                         |
| Consent and its events          | Patient      | many                           | A withdrawal is never undone here                       |
| Activity (the health `history`) | Patient      | many                           | Read only                                               |

**State transitions**:

- Patient: Awaiting Assessment → Care Plan Required (supervisor assesses) → Care
  Active (first plan approved) → Inactive Care (discharged, final here).
- Care plan: Draft → Active (approved) → Superseded (a newer one is approved) or
  Ended (discharge). Editing an active plan starts a new draft.
- The author of a plan may approve it.

**API surface**: all under `/api/v1/admin/tenant/patients`, with a bearer token.
Reads need `PATIENT_CARE.read`, writes need `PATIENT_CARE.write`.

| Endpoint                                                   | Method            | Used for                       | Key errors                                                             |
| ---------------------------------------------------------- | ----------------- | ------------------------------ | ---------------------------------------------------------------------- |
| `/`                                                        | GET, POST         | List (`status`, `search`), add | `EMAIL_IN_USE`, `INVALID_NIN`, `INVALID_PHONE`, `SUPERVISOR_NOT_FOUND` |
| `/summary`                                                 | GET               | The figures                    |                                                                        |
| `/{id}`                                                    | GET, PUT          | Record, edit                   | 404, `EMAIL_LOCKED`                                                    |
| `/{id}/discharge`                                          | POST              | Discharge                      | `ACTIVE_VISIT`                                                         |
| `/{id}/export`                                             | GET               | CSV of the whole record        |                                                                        |
| `/{id}/assessment`, `/assessment/reminder`                 | GET, POST         | View, remind the supervisor    | `NO_SUPERVISOR`, `ALREADY_ASSESSED`                                    |
| `/{id}/care-plans`, `/{planId}`, `/approve`                | GET, POST, PUT    | Plans                          | `ASSESSMENT_REQUIRED`, `DRAFT_EXISTS`, `NOT_A_DRAFT`                   |
| `/{id}/health-profile` and its lists, `/status`, `/remove` | GET, POST, PUT    | Health profile and history     | `TIMES_REQUIRED`, `DAYS_REQUIRED`                                      |
| `/{id}/updates/{updateId}/review`                          | POST              | Settle a patient update        |                                                                        |
| `/{id}/devices`                                            | GET, POST, DELETE | Devices                        | `CONSENT_REQUIRED`, `DEVICE_IN_USE`                                    |
| `/{id}/visits`, `/{id}/emar`                               | GET               | Visit history, doses           |                                                                        |
| `/{id}/family`                                             | GET, POST, DELETE | Family access                  | `FAMILY_LIMIT_REACHED`                                                 |
| `/{id}/consents`, `/{code}/withdraw`                       | GET, POST         | Consents                       | `CANNOT_WITHDRAW`                                                      |
| `/api/v1/admin/tenant/options/{kind}`                      | GET               | Carer and supervisor names     |                                                                        |

**Value sourcing** (the new values, and the built ones that are not plain
fields):

| Action                         | Value                        | Source                                                                                                                                                                                                          |
| ------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Search                         | Matching patients            | `search` on the list call, from the text on the page                                                                                                                                                            |
| Approve a plan                 | Medications already taken    | Fresh `health-profile.medications`, compared by name with the fresh draft's `plan.medications`. Leaves out a `status` known to mean ended; an unknown one still counts                                          |
| Approve a plan                 | Which ones to leave out      | Names in the active plan being replaced (its fresh `plan.medications`), because its approval put them there                                                                                                     |
| Approve a plan                 | Which ones would come back   | Names in the draft and in the plan being replaced, but no longer on the health profile                                                                                                                          |
| Approve a plan                 | Whether the draft changed    | The draft's `updatedAt` on screen, compared with a fresh one                                                                                                                                                    |
| Device consent dialog          | Whether to warn              | The consent's `code` is `DEVICE_DATA_INTEGRATION`                                                                                                                                                               |
| Remove a record                | Reason                       | Typed in the dialog, sent as `reason`. The conditions dialog asks once and sends it with each removal                                                                                                           |
| Health history                 | Event, who, when, note       | `health-profile.history`: `event`, `actorName`, `at`, `note`. The API sends no record name or old value                                                                                                         |
| Edit a patient                 | Whether someone else saved   | A fresh `GET /{id}` compared with a snapshot taken when the form opened, over the fields the form sends (`fullName` for both names, the masked NIN for the NIN)                                                 |
| Edit a patient                 | First and last name          | `fullName`, the last word is the last name, until the API sends both                                                                                                                                            |
| Edit a draft                   | Whether someone else saved   | A fresh version list compared with the same snapshot: same version `id`, still a draft, same `updatedAt`                                                                                                        |
| Update a medication or allergy | Whether someone else saved   | The same record in a fresh health profile, compared with a snapshot taken when the dialog opened                                                                                                                |
| Update mobility                | The cognition sent beside it | A fresh health profile, never the cached one. The same the other way round                                                                                                                                      |
| Retry health answers           | What is still missing        | Answers held on the page, less those already in the same list of a fresh health profile. Conditions and allergies match by name; medications by name, dosage, frequency and times. Each saved entry counts once |
| Add a patient                  | Walking, aids, medical notes | Labelled lines at the end of `intakeNotes`                                                                                                                                                                      |
| Care plan                      | Care tasks                   | A labelled line at the end of `personalCareNote`                                                                                                                                                                |

**Key rules**:

- _Comparing names._ Trim, ignore case, and treat repeated spaces as one.
- _Approval warning._ It sits in the approve dialog and says "Already on this
  patient's medication list: …. Approving may add it twice." One that would come
  back says "Removed from the medication list earlier. Approving adds it again."
  Opening the dialog loads the health profile, the draft and the active plan
  fresh, and the confirm button waits until that finishes or fails. If the draft
  changed, only Reload is offered. If the health profile or the active plan does
  not load, the dialog says the check could not be done and approval stays
  possible. If the draft does not load, it offers Try again instead. If the live
  test shows that a new version adds its medications a second time, stop leaving
  out the replaced plan's.
- _Edit clash._ The check runs on Save, against the snapshot, never against the
  cached record, which refreshes in the background. If nothing changed, it
  saves. If something changed, a dialog offers Reload (drops what was typed) and
  Save anyway. Reload opens the form again from the fresh record. Only Reload is
  offered when saving could not work: the draft was approved, someone else
  started a draft, the patient was discharged, or the medication or allergy is
  gone. If the check itself fails, nothing is saved and the form keeps its
  values. A new version of an approved plan also checks that the same version is
  still active.
- _Retry screen._ It replaces the form once the patient exists, so the patient
  is never added twice. It lists each unsaved answer with Try again and a link
  to the patient's Health profile, which opens in a new tab so the list stays.
  Leaving with answers unsaved asks first
  (`features/roles/hooks/useDiscardGuard.ts`). The answers live in page memory
  only, never in browser storage. A retry reads the health profile first,
  because a save that timed out may have worked. If that read fails, it sends
  nothing and says so.
- _Search._ It waits 300 ms after typing, goes back to page 1, and shows its own
  "no match" state with a clear button.
- _Health history._ Newest first, ten rows, then Show all. An unknown `event` is
  shown as plain words ("UPDATE_REVIEWED" becomes "Update reviewed"). The
  messages after a removal stop promising that the old record is kept there.
- _Care plan._ It needs an assessment. Visit days match the frequency. A
  medication needs a name, dosage, route, frequency and times.
- _Patient submissions._ They never replace the clinical record until reviewed.
- _Carers._ Any active carer can be assigned. Whether they are trained is for
  the server to check.

**Dialog wording**:

- Discharge: "Are you sure you want to discharge this patient? This cancels
  their upcoming visits, ends their care plan and medications, and removes
  family app access. It cannot be undone. Their past records are kept."
- Device consent: "Withdrawing this also unlinks the patient's devices, so new
  readings stop."

**Security model** (Nigeria Data Protection Act, NDPA; health data counts as
sensitive):

- The server enforces every permission and keeps patients inside their own
  organisation. The portal only hides controls.
- The NIN (national ID number) is shown masked and never prefilled.
- Names, emails and phone numbers never go into the page URL, and health answers
  never go into browser storage or logs. Cached data is cleared at sign out.
- The server keeps an audit trail of views, changes and exports. This portal
  cannot prove that, so it is a question for the backend.

**Configuration required**: none new. `NEXT_PUBLIC_API_REAL` switches the
`patients` and `pickers` groups to the real API.

**Critical test scenarios**:

- Add a patient, plan their care and approve it, verifies **AC-3**, **AC-5**
- A draft medication matches one from intake, then the same plan's next version
  does not warn, and one removed from the health profile is named as coming
  back, verifies **AC-18**
- Another admin saves between opening and saving a patient, a draft and a
  medication, even after a background refresh, verifies **AC-22**
- An allergy save times out but worked, and the retry does not add it again,
  verifies **AC-23**
- A read only admin sees no export and no empty menu button; a discharged
  patient can still be exported, verifies **AC-12**, **AC-24**

## Build plan

The screens exist, so each step is one small strand through every layer: API
call, mock, screen and test. The riskiest for patients come first.

1. Run the "Real API" steps in [verify.md](verify.md) with a test tenant login,
   and correct any word the server refuses. Also check what only the live API
   can show: doses appear in the eMAR within the hour for each scheduled
   frequency, from the health profile and from an approved plan; the visit
   frequency words are accepted; approving a second version does or does not
   double its medications; which medication statuses mean ended; and what the
   history `event` and `note` hold. It needs a login, so the steps below need
   not wait for it, but release does, satisfies **AC-25**
2. Approval warning, with its check against the active plan, satisfies **AC-18**
3. Retry screen after Add Patient, satisfies **AC-23**, **AC-15**
4. Edit clash check for patients, plans, medications and allergies, and fresh
   values for mobility and cognition, satisfies **AC-22**, **AC-6**
5. Removal reason, in the conditions dialog too, and the health history card,
   satisfies **AC-20**, **AC-21**
6. New dialog wording. Also rename the mock consent code `DEVICE_DATA` to
   `DEVICE_DATA_INTEGRATION`, as the API names it, satisfies **AC-19**
7. Export behind `PATIENT_CARE.write`, with the menu button hidden when it would
   be empty, satisfies **AC-24**, **AC-12**
8. Search box on the list. The mock search must also match email, satisfies
   **AC-17**
9. Run the full checks for what is already built, satisfies **AC-1** to
   **AC-14** and **AC-16** (component tests only)

## Code area

- `features/patients/**`, `app/(admin)/patients/**`
- `features/pickers/**`, `lib/api/groups.ts`, `lib/csv.ts`
- `mocks/handlers/patients.ts`, `mocks/handlers/pickers.ts`,
  `mocks/fixtures/patients.ts`
- `features/shell/nav.ts`, `features/permissions/routes.ts`

## Consequences

**Positive**:

- The steps most likely to harm a patient now warn or recover.
- Fewer people can take full health records out of the system.

**Negative / tradeoffs**:

- Four additions are not in the Figma: search, health history, the retry screen
  and the clash dialog. A designer may want to change them.
- The clash check adds one request to each save and leaves a tiny gap between
  the check and the save. Only a version check on the server closes it.
- Medication names are typed, so the approval warning misses different spellings
  and brand names. It helps, it does not guarantee.
- Walking, aids and care tasks live inside notes, so they cannot be filtered or
  reported on.
- Search text is lost when you open a patient and come back.
- A new patient waits until a supervisor assesses them elsewhere.

**Neutral**:

- Read only admins lose the export they have today.
- The Care request code stays in the app, unused, until its endpoint exists.

## Follow-up

Questions and requests for the backend team:

- [ ] When a plan is approved, are medications already on the list merged, and
      are those from the replaced plan ended? Merging on the server is the real
      fix for double doses.
- [ ] Publish fixed lists for frequency, route, mobility and cognition.
- [ ] Send first and last name on the patient record.
- [ ] Add a version check to the patient and care plan saves.
- [ ] Send each carer's training status, or refuse untrained carers.
- [ ] Limit export to `PATIENT_CARE.write`, and record each export in the audit
      trail. Hiding the button does not stop a direct call.
- [ ] Say in the health history which record changed and what it was before.
- [ ] Which medication statuses mean it has ended?
- [ ] Add endpoints for care requests, and fields for walking, mobility aids,
      care tasks and proof of address.

Others:

- [ ] Confirm that supervisors have somewhere to record an assessment. Without
      it, no patient can get a care plan.
- [ ] Ask the designer to review the four additions.
- [x] Update `verify.md` with steps for AC-17 to AC-25 when they are built.
