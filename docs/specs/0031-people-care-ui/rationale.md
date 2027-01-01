# 0031. People & Care: the reasoning

Build details are in [index.md](index.md).

## Context

People & Care was built before anyone designed it. Oluwaseun Jayeoba authorized
that on 2026-12-30, first on stub data, then on the real API on 2027-01-01. The
spec recorded assumptions and said a proper decision was still owed.

The Figma and the API were made separately and disagree in places. The API does
more than some screens say: discharge also ends medications, and approving a
plan also adds to the medication list. It also has no field for some answers the
Figma asks for.

The records are health data about vulnerable people, covered by the Nigeria Data
Protection Act. A lost allergy or a doubled dose matters far more here than an
extra click. There is one developer and a deadline at the end of January 2027,
so a rebuild is not realistic.

## Options considered

### Option 1: Ratify it exactly as built

Accept the screens, follow the Figma, and raise every gap with the backend.

**Pros**:

- No more work, and the screens match the design.

**Cons**:

- Double doses, lost allergies and overwritten edits stay possible until the
  backend acts.

### Option 2: Keep it and add safeguards in the portal

Keep the structure, add small checks and warnings, and ask the backend for the
lasting fixes.

**Pros**:

- Covers the risks now, in small steps that can each ship alone.

**Cons**:

- Some checks are only best effort, and four pieces are not in the Figma.

### Option 3: Wait for the backend and a new design

Hold the release until the API has fixed lists, version checks and the missing
fields.

**Pros**:

- The cleanest result, with rules enforced in one place.

**Cons**:

- No control over the timing, and likely to miss the deadline.

## Rationale

Option 2 fits the risk and the deadline. The screens work and are well tested
against mocks, so replacing them buys nothing. The gaps are at the edges, where
one action has an effect the screen does not mention or a save fails quietly.
Those can be fixed here in small steps.

The server is still the right place for the lasting rules: merging medications,
checking versions, checking training and limiting export. The portal's checks
are a safety net until then, which is why the approval warning never blocks.

## Decisions by Oluwaseun Jayeoba, 2027-01-01

| Question                    | Decision                                             |
| --------------------------- | ---------------------------------------------------- |
| Answers with no API field   | Labelled lines in the notes; proof of address hidden |
| Health answers on Add       | Saved after the patient; no health card on Edit      |
| Care tasks                  | A labelled line in the personal care note            |
| Care request tab            | Keep the code, hidden                                |
| Same medication twice       | Warn before approval, do not block                   |
| Recording an assessment     | The supervisor, outside this portal                  |
| Hidden effects of an action | Say them in the discharge and device consent dialogs |
| Export                      | Only with `PATIENT_CARE.write`                       |
| Two admins editing          | Check before saving                                  |
| Splitting the full name     | Keep the guess, ask the backend for both fields      |
| Guessed words               | Test live, then ask for fixed lists                  |
| Finding a patient           | Add a search box                                     |
| Removing a health record    | A reason is required                                 |
| Choosing a carer            | Any active carer; ask the backend to check training  |
| Approving your own plan     | Allowed                                              |
| Health answers that fail    | Keep the list and offer a retry                      |
| Update history              | Show a simple list                                   |
| Privacy rules               | Nigeria Data Protection Act                          |

Settled while writing:

- **Search text stays out of the URL.** The question said it would be in the
  URL. That breaks the project's own rule for personal data
  (`components/patterns/data-table/table-filters.ts`), so it stays on the page.
- **The approval warning ignores the plan being replaced.** Otherwise every new
  version would warn about its own medications.
- **A cross check by a second model found seven gaps.** Oluwaseun Jayeoba chose
  the recommended fix for each: a reason when conditions are unticked, naming
  medications that would come back, a history limited to what the API sends,
  closer matching on retry, a fresh read before changing a medication or
  allergy, no approval of a draft that changed, and ignoring only medications
  known to have ended.
- **Export shows for discharged patients.** Their record is often what someone
  asks for. The runner up was hiding it with the other actions.

## Earlier choices that still hold

- People & Care is one sidebar link to `/patients`. KYC, Users and Supervisors
  left the sidebar; their pages stay.
- Times are 24 hour. Colours, badges and dates follow `docs/design.md`; sizes
  and spacing follow the Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4676:99356`).
- Revoking family access asks first, though the Figma does not draw it.
- Choosing any personal care need suggests the same six care tasks.
- Taken as slips in the Figma: PT and PC patient codes (PC is used), an age that
  does not match the birth date, "Content" for Consent, mobility words used as
  allergy severities, and counts that do not match the rows.
