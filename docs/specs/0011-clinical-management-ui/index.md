# 0011. Clinical Management, the five clinical pages on the live API

**Date**: 2027-01-01 **Status**: In Progress

## Summary

Clinical Management has five pages: Incident logs, EWS/NEWS2 (early warning
scores), eMAR/Medication (the record of each dose), Biometrics and Clinical
review. The screens exist but show made up data. This spec keeps their
structure, connects them to the real API, and settles the rules the Figma left
open. The biggest one: a clinician must choose to approve or withhold a dose
that is blocked by a drug interaction.

## Requirements

**User stories**:

- As a clinician, I want to see blocked and missed doses quickly, so that a
  carer on a visit is not left waiting.
- As a clinical lead, I want to review and sign off incidents, so that each one
  has a recorded outcome.
- As a clinician, I want to follow scores, devices and review dates, so that I
  notice a patient who needs attention.
- As an admin who may only view, I want to read these pages without controls I
  cannot use.

**Acceptance criteria** (the screens are built on stub data; none of these is
met on the live API yet):

_All pages_

- **AC-1**: A tenant admin with `CLINICAL_MANAGEMENT.read` sees the five pages
  under Clinical Management. Without it, or on the platform portal, nobody does.
- **AC-2**: Figures and lists come from the API. It filters and pages the
  incident, eMAR, EWS and review lists, six to a page. Tab, filters and page
  live in the URL. Search text does not.
- **AC-3**: Loading, empty, no match, failed and unknown record each have their
  own state. A failed refresh keeps what is on screen and says so. If the API
  refuses access, the data goes at once.
- **AC-4**: Controls the admin may not use are hidden. Sign off and saving
  thresholds need `CLINICAL_MANAGEMENT.configure`. Every other save needs
  `CLINICAL_MANAGEMENT.write`.
- **AC-5**: Just before a clinical decision is sent, the record is read again.
  If someone else already decided, nothing is sent and their decision shows. If
  that read fails, nothing is sent.

_Incidents_

- **AC-6**: The list shows four figures, a banner counting incidents unresolved
  for more than 48 hours, status tabs, and filters for search, severity and date
  raised. All of them combine.
- **AC-7**: An incident shows what was reported, action taken, NEWS2 score,
  safeguarding reference and history. Attachments are listed by name and size,
  with a line saying they cannot be opened here yet.
- **AC-8**: An open incident can be marked as under review. It can be signed off
  with a note of at least 20 characters, and the form says that the note goes to
  the carer.

_eMAR_

- **AC-9**: The list opens on all dates, with tabs All, Administered, Missed,
  Pending and Blocked, search, and a scheduled date filter. Each row shows its
  scheduled date.
- **AC-10**: The eMAR figures, banner and list refresh every 60 seconds while
  the browser tab is visible. The banner counts interactions awaiting a decision
  and opens the Blocked tab.
- **AC-11**: A flagged interaction needs a choice, Approve the dose or Withhold
  the dose, with neither chosen at first, and a note of at least 20 characters.
  The form says that the note goes to the carer.
- **AC-12**: Approve opens a dialog naming the patient, medication and warning
  before anything is sent. Withhold is sent without one. A dose whose patient or
  medication is missing cannot be approved, only withheld.
- **AC-13**: A missed dose takes a follow up note of at least 10 characters, as
  often as needed. Saved notes show in the history. No "open" or "closed" label
  shows.

_EWS/NEWS2_

- **AC-14**: The list shows four figures, status tabs and search. The hints use
  the saved data gap hours. Until thresholds are saved once, a banner says they
  are pending sign off.
- **AC-15**: A patient's page shows the latest score, trend, history and score
  parts. When fewer than 7 readings were scored, it says "Scored from 5 of 7
  readings, so it may be too low", and each history row shows its own count.
- **AC-16**: Threshold settings opens a dialog with the breach score (1 to 20)
  and data gap hours (1 to 168). It says that they apply to every patient, that
  saving counts as the clinical sign off, who saved them last, and that the
  mobile app's Red Zone alerts keep their own rule. Until the first sign off,
  the values can be saved unchanged.

_Clinical review_

- **AC-17**: The list shows four figures, status tabs, search and a cycle
  filter.
- **AC-18**: A review can be scheduled with a patient, cycle, due date, overdue
  days and optional notes. The due date starts at one cycle from today and
  cannot be in the past. A second open review with the same cycle is refused
  with a clear message.
- **AC-19**: Completing a review needs a note of at least 20 characters. There
  is no "Mark as complete" checkbox. The message says when the next one is due.
- **AC-20**: Schedule settings changes the due date, overdue days and notes, and
  shows the cycle as read only. An old due date, or overdue days outside our
  range, may stay unchanged, but a new value must follow the rules. A completed
  review cannot be changed.

_Biometrics_

- **AC-21**: Choosing a patient shows their consent and devices, linked ones
  first, then unlinked ones with an Unlinked badge. The heading counts only
  linked devices.
- **AC-22**: A device can be linked with any of the five types, an ID and an
  inactivity limit of 1 to 720 hours. Missing consent, or an ID already in use,
  is refused with a clear message.
- **AC-23**: A device page shows its state, battery, last reading, alerts and
  history. The inactivity limit can be changed and the device unlinked, but
  neither once it is unlinked.

_Saves_

- **AC-24**: Changing a review schedule, the thresholds or an inactivity limit
  asks first when someone else changed the same values meanwhile.

## Decision

**Chosen option**: Option 2, keep the five pages, connect them, and change the
clinical actions where the API needs more than the Figma drew.

The live API and the Figma are the model for this module. Where they disagree,
the API wins.

**Implementation skills**: `tanstack-query` · `msw`

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns the data, so there is no migration. Types
come from `lib/api/openapi.json` through `features/clinical/types.ts`.

| Entity        | Key                           | How many                        | Wire types                                    |
| ------------- | ----------------------------- | ------------------------------- | --------------------------------------------- |
| Incident      | `id` (`reference` for people) | many per patient                | `IncidentRow`, `IncidentDetail`, `Attachment` |
| Dose          | `id`                          | many per patient and medication | `DoseRow`, `DoseDetail`                       |
| Interaction   | part of the dose              | one at most                     | `Interaction`                                 |
| EWS reading   | `readAt`, under the patient   | up to 60 in 90 days             | `EwsRow`, `EwsDetail`, `EwsReading`           |
| Thresholds    | one set per tenant            | one                             | `ClinicalThresholds`                          |
| Review        | `id`                          | one open per patient and cycle  | `Review`, `ReviewDetail`                      |
| Device        | `id` (`deviceRef` for people) | many per patient                | `Device`, `DeviceDetail`, `Biometrics`        |
| History entry | `id`                          | many per record                 | `Activity`                                    |

**State transitions** (the API decides them):

- Incident: Open → Under review → Resolved. Open can go straight to Resolved.
  Resolved is final.
- Interaction: Pending → Approved or Withhold. Final in this portal.
- Dose: Pending, Administered, Missed or Blocked. The portal never works out the
  next status after a decision. It shows the one the API returns.
- Review: Upcoming → Due soon → Overdue, and any of them → Completed. Completing
  creates the next review, one cycle from today.
- Device: Active → Unpaired. Final for that link.

**API surface**: all under `/api/v1/admin/tenant/clinical`, with a bearer token.
Reads need `.read`.

| Endpoint                          | Method | Key inputs                                                   | Returns              | Permission | Key errors                              |
| --------------------------------- | ------ | ------------------------------------------------------------ | -------------------- | ---------- | --------------------------------------- |
| `/incidents`                      | GET    | `status`, `severity`, `search`, `from`, `to`, `page`, `size` | page of rows         | read       |                                         |
| `/incidents/summary`              | GET    |                                                              | `LogSummary`         | read       |                                         |
| `/incidents/{id}`                 | GET    |                                                              | `IncidentDetail`     | read       | 404                                     |
| `/incidents/{id}/review`          | POST   | `{}`, no note                                                | `IncidentDetail`     | write      |                                         |
| `/incidents/{id}/sign-off`        | POST   | `note`                                                       | `IncidentDetail`     | configure  | 409 `ALREADY_RESOLVED`                  |
| `/emar`                           | GET    | `status`, `search`, `from`, `to`, `page`, `size`             | page of rows         | read       |                                         |
| `/emar/summary`                   | GET    |                                                              | `EmarSummary`        | read       |                                         |
| `/emar/{doseId}`                  | GET    |                                                              | `DoseDetail`         | read       | 404                                     |
| `/emar/{doseId}/interaction`      | POST   | `decision`, `note`                                           | `DoseDetail`         | write      |                                         |
| `/emar/{doseId}/follow-up`        | POST   | `note`                                                       | `DoseDetail`         | write      |                                         |
| `/ews`                            | GET    | `status`, `search`, `page`, `size`                           | page of rows         | read       |                                         |
| `/ews/summary`                    | GET    |                                                              | `EwsSummary`         | read       |                                         |
| `/ews/{patientId}`                | GET    |                                                              | `EwsDetail`          | read       | 404                                     |
| `/ews/thresholds`                 | GET    |                                                              | `ClinicalThresholds` | read       |                                         |
| `/ews/thresholds`                 | PUT    | `breachScore`, `dataGapHours`                                | `ClinicalThresholds` | configure  |                                         |
| `/reviews`                        | GET    | `status`, `cycle`, `search`, `page`, `size`                  | page of rows         | read       |                                         |
| `/reviews/summary`                | GET    |                                                              | `ReviewSummary`      | read       |                                         |
| `/reviews`                        | POST   | `patientId`, `cycle`, `dueOn`, `overdueAfterDays`, `notes`   | `ReviewDetail`       | write      | 409 `ALREADY_SCHEDULED`                 |
| `/reviews/{id}`                   | GET    |                                                              | `ReviewDetail`       | read       | 404                                     |
| `/reviews/{id}`                   | PUT    | the same body; patient and cycle sent back unchanged         | `ReviewDetail`       | write      |                                         |
| `/reviews/{id}/complete`          | POST   | `note`                                                       | `ReviewDetail`       | write      |                                         |
| `/biometrics/{patientId}`         | GET    |                                                              | `Biometrics`         | read       | 404                                     |
| `/biometrics/{patientId}/devices` | POST   | `deviceType`, `deviceRef`, `inactivityHours`                 | `Device`             | write      | 409 `CONSENT_REQUIRED`, `DEVICE_IN_USE` |
| `/devices/{deviceId}`             | GET    |                                                              | `DeviceDetail`       | read       | 404                                     |
| `/devices/{deviceId}`             | PATCH  | `inactivityHours`                                            | `DeviceDetail`       | write      |                                         |
| `/devices/{deviceId}`             | DELETE |                                                              | `Device`             | write      |                                         |

`page` counts from 0. The Biometrics and Schedule Review patient lists come from
the existing `pickersQueries.options("patients")`, which holds at most 200
active patients.

**Value sourcing** (values that are not plain fields, or whose stub field has no
match in the API):

| Where             | Value                        | Source                                                                                                                                                                                                                               |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Every list        | Figures                      | The `summary` call. Never counted from the rows                                                                                                                                                                                      |
| Every record      | History title, who and when  | `Activity.event`, `actorName` ("System" when missing) and `at`. An event in capitals goes through `humanizeEnum`; other text shows as sent. `note` shows below it                                                                    |
| Every page        | A person's picture or role   | Not in the API. Initials from the name, and no role                                                                                                                                                                                  |
| Every page        | "Today"                      | The calendar day in Lagos, from `toIsoDate`                                                                                                                                                                                          |
| Every page        | Unknown status or type       | Plain grey words from `humanizeEnum`                                                                                                                                                                                                 |
| Every page        | A missing name, word or date | "Not recorded". For a patient, `patientCode` first. A link with no id is not shown                                                                                                                                                   |
| Incidents         | The 48 hour banner           | `LogSummary.overdue`                                                                                                                                                                                                                 |
| Incident card     | Extra badges                 | `escalated` shows "Escalated", `overdue` shows "Over 48 hours"                                                                                                                                                                       |
| Incident          | Type and severity words      | `category` and `severity`. Critical and High are red, Medium amber, Low blue                                                                                                                                                         |
| Incident          | Date raised                  | `reportedAt`, else `occurredAt`. When both exist, the page shows both. Which one the date filter reads is the API's choice                                                                                                           |
| Incident          | Safeguarding                 | `safeguardingRef`: "Flagged" and the reference, else "Not flagged"                                                                                                                                                                   |
| Incident          | Visit link                   | `visitId` to `/visits/{id}`, only with `VISITS_OPERATIONS.read`                                                                                                                                                                      |
| eMAR banner       | The count                    | `EmarSummary.pendingInteractions`                                                                                                                                                                                                    |
| eMAR list         | The time column              | `recordedAt` for an administered dose, else "Not administered". `scheduledAt` has its own column                                                                                                                                     |
| eMAR list         | No scan                      | `barcodeStatus` missing shows "No scan recorded"                                                                                                                                                                                     |
| Dose              | The interaction card         | Shown whenever `interaction` exists, whatever the dose status. The form shows only while `interaction.status` is PENDING; then the decision, note, reviewer and time                                                                 |
| eMAR list         | Visit                        | `visitRef` only. The visit date is not in the API, so it goes                                                                                                                                                                        |
| eMAR figures      | Hints                        | All four count today, except interactions, which count every one awaiting a decision (`ASSUMED:`). "Recorded doses" becomes "Today"                                                                                                  |
| Dose              | Medication schedule          | `frequency`, else "Not recorded". `dosage`, `route` and `instructions` each have their own line                                                                                                                                      |
| Dose              | Barcode card                 | `barcodeStatus`, with `verificationMethod` and `barcodeIssue` when sent. The scan time is not in the API, so it goes                                                                                                                 |
| Dose              | Oversight words              | From `interaction.status`: "Awaiting a clinician's decision", "Approved by a clinician" or "Withheld by a clinician". No interaction: "No interaction flagged"                                                                       |
| Dose              | The warning text             | `interaction.warnings`, else "No warning text recorded", in the dialog too. `carerNote` is labelled "Carer's note" (`ASSUMED:`) and hidden when missing. The stub's drug names, risk list and "Mid-visit" have no source, so they go |
| Dose              | Missed reason                | `dose.reason`, else "No reason recorded"                                                                                                                                                                                             |
| Dose              | Visit status                 | Not in the API, so the line goes from Outstanding steps                                                                                                                                                                              |
| Dose, EWS         | "Open patient" links         | `patientId` to `/patients/{id}`, on its eMAR tab from a dose, only with `PATIENT_CARE.read`                                                                                                                                          |
| EWS list          | Hint hours                   | `EwsSummary.thresholds.dataGapHours`                                                                                                                                                                                                 |
| EWS list          | Pending sign off             | `thresholds.signedOff` is false                                                                                                                                                                                                      |
| EWS patient       | Partial score warning        | `latest.parametersScored` below 7                                                                                                                                                                                                    |
| EWS patient       | Score and trend              | The total is `latest.score`, never a sum of the parts. The trend is the newest three of `history`, oldest first                                                                                                                      |
| EWS patient       | Score part names             | A fixed word for each of the seven parameters, such as "Oxygen saturation" for SPO2                                                                                                                                                  |
| EWS patient       | Why a low score is a breach  | `latest.breach` is true, `latest.score` is below `breachScore` from `/ews/thresholds`, and a part has `points` of 3: "One reading scored 3 points, which counts as a breach."                                                        |
| EWS patient       | No readings                  | `latest` missing: "No readings in the last 90 days"                                                                                                                                                                                  |
| EWS patient       | "Active patient"             | Not in the API, so the words go                                                                                                                                                                                                      |
| Thresholds dialog | Who saved last               | `updatedBy` and `updatedAt`, else "Not saved yet"                                                                                                                                                                                    |
| Schedule Review   | The first due date           | `nextDueFrom(today, cycle)`, again when the cycle changes, until the admin edits the date                                                                                                                                            |
| Review            | The next due date            | After completing: the list asked again. In the message: `nextDueFrom(today, cycle)`, as the API describes                                                                                                                            |
| Biometrics        | The patient's name           | The picker, else `patientName` on a device, else "This patient"                                                                                                                                                                      |
| Device            | Connection                   | `connectionStatus`: Connected, Inactive, Never connected, Unlinked                                                                                                                                                                   |
| Device            | Pairing, and unlinked        | `status`: ACTIVE is Paired. UNPAIRED is Not paired, and is what "unlinked" means everywhere in this spec                                                                                                                             |
| Device            | Inactivity banner            | `connectionStatus` is INACTIVE, with `inactivityHours` and `lastSeenAt`. The stub's alert time has no source, so it goes                                                                                                             |
| Device            | Alerts                       | The `alerts` count                                                                                                                                                                                                                   |
| Device            | Consent                      | `DeviceDetail.consentStatus`, and `Biometrics.consentStatus` on the list, with the words People & Care uses                                                                                                                          |

**Key rules**:

- _Decision check (AC-5)._ Use `readFresh`. Marking as under review continues
  only if the incident is still Open. Sign off continues only if it is not
  Resolved. An interaction decision continues only if it is still Pending, and
  is read after the Approve dialog, not before. Completing a review continues
  only if it is not Completed. Otherwise the page shows the new record with a
  notice, such as "Already decided by Helen Adeyemi". The name is
  `signedOffByName`, `reviewedBy` or `completedByName`, else the newest history
  `actorName`, else "someone else". A 409 `ALREADY_RESOLVED` does the same. A
  follow up note only adds to the history, so it needs no check.
- _Clash check (AC-24)._ Use `readFresh`, then `useClash` and `ClashDialog`.
  Compare `dueOn`, `overdueAfterDays` and `notes` for a review, both numbers for
  the thresholds, and `inactivityHours` for a device. A review completed, or a
  device unlinked, in the meantime offers only Reload.
- _A lost answer._ If a decision fails with no answer from the server, never
  send it again automatically. Keep the note and say "We could not confirm this
  was saved. Check the record before trying again." Reading the record again
  settles it.
- _Typed notes._ A background refresh never clears a note being typed. A detail
  page does not refresh on a timer.
- _Two permissions on one incident._ Write shows "Mark as Under Review".
  Configure shows the note and Sign Off. Each works without the other. With
  Write only, a line says "Signing off needs the Configure permission."
- _After a save._ Put the answer in the record's cache, and ask for that
  section's lists and figures again. Linking or unlinking a device also
  refreshes that patient's devices in People & Care.
- _eMAR refresh._ A 60 second `refetchInterval` on the list and the summary,
  paused while the browser tab is hidden, and stopped once access is refused. If
  the newest attempt failed, a warning line says when the page was last updated,
  with Try again.
- _Other pages._ Nothing counts as fresh when a page opens, as on Renewals.
- _Filters the API does not have._ EWS and Reviews lose their date filter.
- _Limits that are ours, marked `ASSUMED:`._ Note minimums 20 and 10, clinical
  note maximum 2000, schedule notes maximum 500, overdue days 1 to 30, and 1 to
  720 hours when changing an inactivity limit. If the server refuses a value,
  its message shows by the field. The threshold ranges, and 1 to 720 hours when
  linking a device, come from the API docs.
- _Threshold settings_ leaves the eMAR page. The API has no eMAR thresholds.
- _EWS history_ shows 10 readings at a time, paged in the browser. The devices
  table shows every device, with no paging.
- _Blocked tab._ The API does not say which blocked doses still await a
  decision, so a line on the tab reads "This list can include doses already
  decided. Open a dose to check."
- _First sign off._ The thresholds dialog enables Save with unchanged values
  while `signedOff` is false. After that, it needs a change, like the other
  settings.
- _Incident address._ `/clinical/incidents/[ref]` becomes `[id]`, because the
  API looks incidents up by id.
- _Reuse._ The device types, their words, the inactivity range and the consent
  words come from `features/patients/`. Delete the copies, and the ID format
  rule with them.

**Security model** (Nigeria Data Protection Act, NDPA; health data counts as
sensitive):

- The server enforces permissions and keeps records inside their organisation.
  The portal only hides controls.
- Names, search text and notes never go into the URL or logs. Record ids may be
  in the URL.
- Notes on a sign off or an interaction reach the carer, so each form says so
  before anyone types.
- An audit trail of who decided, and who viewed, is required. The server must
  keep it. The history shows decisions, but this portal cannot prove that views
  are recorded.

**Configuration required**: no new variables. A new `clinical` endpoint group
joins `lib/api/groups.ts`. With `NEXT_PUBLIC_API_REAL=all`, it goes to the real
backend at once.

**Critical test scenarios**:

- Sign off an incident from the list to the resolved page, verifies **AC-6**,
  **AC-8**
- An admin with Write only cannot sign off, one with Configure only can, and a
  reader sees no control, verifies **AC-4**
- A colleague withholds a dose while the Approve dialog is open: Approve sends
  nothing, and the page shows Withhold, verifies **AC-5**, **AC-12**
- Saving an interaction with no choice, or a short note, sends nothing, verifies
  **AC-11**
- The read before a save fails: nothing is sent and the note stays, verifies
  **AC-5**
- A dose is blocked while the eMAR page is open: the banner appears within a
  minute, and a hidden tab sends nothing, verifies **AC-10**
- Access is refused during a refresh: no patient name stays on screen, verifies
  **AC-3**
- A score from 5 of 7 readings carries the warning, and one from 7 does not,
  verifies **AC-15**
- The first threshold save, with the values unchanged, removes the banner,
  verifies **AC-14**, **AC-16**
- A blocked dose with no medication name can be withheld but not approved,
  verifies **AC-12**
- A review with 45 overdue days can still have its due date changed, verifies
  **AC-20**
- Scheduling a second monthly review for one patient shows the message, verifies
  **AC-18**
- Linking without consent, then with an ID in use, shows two different messages,
  verifies **AC-22**
- Near midnight in Lagos, with the browser in another time zone, "today" is the
  Lagos day, verifies **AC-18**

## Build plan

Incidents comes first as the thin thread through API call, mock, screen and
test. Each later step adds one strand the same way, and deletes its stub.

1. Add the `clinical` group, its mock handlers, and `features/clinical/types.ts`
   with key tests. Connect the incident list, figures and filters, satisfies
   **AC-1**, **AC-2**, **AC-3**, **AC-6**
2. Incident record by id, mark as under review, and sign off behind Configure,
   with the decision check. Give the mock Clinical Manager Configure, and mark
   it `ASSUMED:`, satisfies **AC-4**, **AC-5**, **AC-7**, **AC-8**
3. eMAR list, Blocked tab, banner and 60 second refresh, satisfies **AC-9**,
   **AC-10**
4. Dose record with Approve or Withhold, its dialog, and follow up notes,
   satisfies **AC-5**, **AC-11**, **AC-12**, **AC-13**
5. EWS list and patient page, satisfies **AC-14**, **AC-15**
6. Thresholds dialog with the clash check, satisfies **AC-16**, **AC-24**
7. Review list, scheduling, completing and schedule settings, satisfies
   **AC-17** to **AC-20**, **AC-24**
8. Biometrics and device pages, using the People & Care device words and sharing
   the mock patients' devices, satisfies **AC-21** to **AC-24**
9. Delete what is left of `features/clinical/stubs/`, and rewrite `verify.md`
   for these criteria, satisfies **AC-1** to **AC-24**
10. Try every page and save on the live API with a tenant login, and correct any
    word the server refuses. Release waits for this, satisfies **AC-1** to
    **AC-24**

## Code area

- `features/clinical/**`, `app/(admin)/clinical/**`
- `mocks/handlers/clinical.ts`, `mocks/fixtures/clinical.ts`, `mocks/store.ts`,
  `mocks/fixtures/stubMe.ts`, `mocks/fixtures/roles.ts`
- `lib/api/groups.ts`, `mocks/handlers/index.ts`
- `features/patients/` (shared device and consent words, device cache)

## Consequences

**Positive**:

- Approving and withholding a dose can no longer be confused.
- A blocked dose shows within a minute, and a colleague's decision is not
  silently replaced.
- A score that may be too low says so.

**Negative / tradeoffs**:

- The decision check is best effort. Two saves in the same second can still
  collide until the server refuses the second one.
- Several screens now differ from the Figma: the Approve and Withhold choice,
  the thresholds dialog, the review form, the Blocked tab and the lost Closed
  label.
- A clinician signs off without being able to open the photos.
- The Blocked tab cannot separate waiting doses from decided ones yet, so with
  many of them a waiting dose takes longer to find.
- Blocked doses show only while the eMAR page is open. There is no alert
  elsewhere in the portal.
- If the live Clinical Manager role lacks Configure, that role cannot sign off
  incidents.
- Patients beyond the first 200 cannot be chosen on Biometrics or for a review.

**Neutral**:

- `/intake` and `/emar` stay reachable by URL and are not part of this.
- The eMAR timer calls the API every minute, which may count as session
  activity.

## Follow-up

Questions and requests for the backend team:

- [ ] Add a way to open an incident attachment.
- [ ] Refuse a second decision on an interaction with a 409, as incidents do.
- [ ] Send the interaction status on each eMAR row, or a filter for it, so the
      Blocked tab can show only doses awaiting a decision.
- [ ] Confirm the dose status after Approve and after Withhold.
- [ ] Confirm what `carerNote` holds, and whether `pendingInteractions` counts
      every day.
- [ ] Confirm that the built in Clinical Manager role has Configure.
- [ ] Return a clear follow up field on a missed dose.
- [ ] Confirm any note length limits, and the severity, category and event
      words.
- [ ] Confirm which date the incident filter reads.
- [ ] Record who viewed a clinical record in the audit trail.
- [ ] Confirm that timed refreshes do not count as session activity.
- [ ] Let the patient picker search beyond 200 patients.

Others:

- [ ] Ask the designer to review the screens that now differ from the Figma.
- [ ] Carry blocked doses into Realtime updates & admin alerts (feature 17), so
      they show on every page.
