# 0019. System Parameters, the settings that reach every organisation

**Date**: 2027-01-02 (first recorded 2026-12-30 as an assumed decision)
**Status**: In Progress

## Summary

Super Admins change ten platform settings on one page: session timeouts, invite
lifespans, the grace period, device and dashboard timings, and support
escalation times. The page is already built on the real API, and this spec
confirms that design. Two things are still to build: a question before each save
that lists every change, and a link to the Audit Log, which shows who changed
what. The Regulatory & Compliance page stays separate (spec 0018).

## Requirements

**User stories**:

- As a Super Admin, I want to change platform settings without a code release so
  that I can respond to how the platform is used.
- As a Super Admin, I want to see exactly what a save will change so that a typo
  never reaches every organisation.
- As a platform admin who may only view settings, I want to read the current
  values without controls I cannot use.

**Acceptance criteria**:

- **AC-1**: `/settings/system-parameters` opens only on the platform portal, for
  admins with `SYSTEM_CONFIGURATION.read`. "System parameters" shows in their
  Settings group. Nobody on the tenant portal can open it.
- **AC-2**: The page shows the five Figma cards, the ten values with their
  units, and the count of signed in admins, all from the API. The invitation
  card keeps the Figma's fixed "Default policy" note.
- **AC-3**: A value the API does not send is an empty box in the form and "Not
  provided" to a reader. All ten must be filled in to save.
- **AC-4**: A value that is not a whole number in its range shows an error on
  its own field, and nothing is sent. See **Ranges** below.
- **AC-5**: L2 must be longer than L1, and L3 longer than L2. If not, the longer
  tier shows the error and nothing is sent.
- **AC-6**: Save is greyed out with "No changes yet" until a value changes.
  Cancel puts back the last saved values. Leaving with unsaved changes asks
  first.
- **AC-7**: Every save that changes something asks first. The question lists
  each changed setting with its value on the server now and its new value, and
  says the changes apply to every organisation within 20 seconds. Cancel, Escape
  or closing it sends nothing and keeps what was typed.
- **AC-8**: The question adds a warning when a session timeout gets shorter, and
  another when the grace period gets shorter or is set to 0 from a missing
  value. A setting that is not being changed never causes a warning. See **The
  question** below.
- **AC-9**: A save first reads the values again. If someone else changed them,
  the admin chooses between reloading and saving anyway. If that read fails,
  nothing is sent. The same check runs once more after the question is
  confirmed, so a list that went out of date is never acted on.
- **AC-10**: After a lost answer, the save is never sent again by itself. What
  was typed stays. If the values did get saved, pressing Save again confirms it
  without asking or sending again.
- **AC-11**: When the server refuses the values, its own message shows above the
  buttons and what was typed stays.
- **AC-12**: A background refresh never replaces what is being typed. With
  nothing typed, it shows at once.
- **AC-13**: An admin without `SYSTEM_CONFIGURATION.write` sees the values only.
  Losing access while the page is open hides the values.
- **AC-14**: "View change history", in the page header, opens the Audit Log
  showing only changes to these settings. It shows to editors and readers alike,
  if they can open the Audit Log (`PLATFORM_MONITORING.read`). It is not on the
  page at all until the backend's filter value is confirmed.
- **AC-15**: The page has been tried on the live API with a real Super Admin
  login, including one save that is then put back. That save changes only
  Dashboard Refresh Interval, by 1 minute. If any of the ten live values is
  missing, nothing is saved and the product owner is asked first.

**Ready to release** needs AC-1 to AC-15. The three ranges the API leaves out do
not hold it up.

## Decision

**Chosen option**: Option 1: keep the built page, add a question before saving,
and link to the Audit Log.

System Parameters stays its own page on `GET` and
`PUT /api/v1/admin/sys/settings/parameters`. Every save is confirmed against a
list of changes, and the Audit Log is the only history.

**Implementation skills**: `tanstack-query` and `msw`, both installed for the
whole machine, not in this repo.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: The backend stores everything, so there is no migration.
One platform wide record holds ten whole numbers. Each may be null or missing in
the contract, and the app turns missing into null.

**Ranges** (limits live in `LIMITS.systemParameters`, `lib/limits.ts`):

| Setting                          | Wire name                   | Range                                 |
| -------------------------------- | --------------------------- | ------------------------------------- |
| Super Admin Session Timeout      | `superAdminTimeoutMinutes`  | 5 to 720 minutes                      |
| Tenant Admin Session Timeout     | `tenantAdminTimeoutMinutes` | 1 or more, the API decides            |
| Super Admin Invite Expiry        | `superAdminInviteHours`     | 1 to 720 hours                        |
| Tenant Invite Expiry             | `tenantInviteDays`          | 1 to 30 days                          |
| Subscription Expiry Grace Period | `gracePeriodDays`           | 0 to 90 days                          |
| BLE Inactivity Alert Threshold   | `bleInactivityHours`        | 1 to 720 hours                        |
| Dashboard Refresh Interval       | `dashboardRefreshMinutes`   | 1 to 60 minutes                       |
| L1 Escalation Threshold          | `l1EscalationHours`         | 1 to 720 hours                        |
| L2 Escalation Threshold          | `l2EscalationHours`         | more than L1, the API decides the top |
| L3 Escalation Threshold          | `l3EscalationHours`         | more than L2, the API decides the top |

Boxes take five digits at most.

**API surface**:

| Endpoint                                | Method | Key inputs                    | Key outputs                                                                 | Auth                                   | Key errors                             |
| --------------------------------------- | ------ | ----------------------------- | --------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------- |
| `/api/v1/admin/sys/settings/parameters` | GET    | none                          | `values` (the ten), `activeSuperAdminSessions`, `activeTenantAdminSessions` | `SYSTEM_CONFIGURATION.read` (assumed)  | 401, 403                               |
| `/api/v1/admin/sys/settings/parameters` | PUT    | all ten values, whole numbers | the same as GET, as saved                                                   | `SYSTEM_CONFIGURATION.write` (assumed) | 400 or 422 shown in the form, 401, 403 |

The contract documents no error codes for either one.

**The order of a save**:

1. Check the form. Stop on any error.
2. Read the values again (`checkClash`, `lib/saving.ts`). Stop if that fails.
3. If the server already has exactly what was typed, say it is saved and stop.
   Nothing is asked or sent.
4. If the server's values differ from the ones the form opened with, ask with
   `ClashDialog`. Go on only for "Save anyway".
5. Ask the question, comparing what was typed with the newest read. After "Save
   anyway" the list therefore also shows a colleague's change being put back.
6. Once confirmed, read the values again. If that fails, stop. If they differ
   from the read the list was made from, send nothing and go back to step 3 with
   the new read, comparing it in step 4 with the read before it.
7. Send once (`sendOnce`). The form then starts again from the values the server
   returned.

**The question** (`useQuestion` and `QuestionDialog`):

- Title: "Save these changes?"
- Text: "They apply to every organisation within 20 seconds."
- List, in page order, changed settings only: "Tenant Invite Expiry: 14 days to
  25 days". An old value the API did not send reads "Not provided".
- Shorter session timeout (either one): "A shorter session timeout can sign out
  admins who are idle now."
- Shorter grace period: "A shorter grace period can suspend organisations
  sooner." When the new value is 0: "With 0 days, organisations get no grace
  once their subscription ends." Show only one of the two.
- A warning shows only for a setting in the list, compared with the newest read.
  With no old value there is no warning, except the one for a grace period of 0.
- Buttons: "Cancel", which has focus first, and "Save changes".
- `Question.text` is plain text today. Widen it to `React.ReactNode`, which the
  dialog below it already takes, so it can hold a list. A screen reader must
  read out the list with the question.

**Value sourcing**:

| Action                      | Value produced or displayed     | Source                                                                                  |
| --------------------------- | ------------------------------- | --------------------------------------------------------------------------------------- |
| Open the page               | the ten values                  | GET, `values`                                                                           |
| Open the page               | signed in admins, and the total | GET, the two session counts, and their sum                                              |
| Open the page               | "Default policy" note           | fixed text from the Figma                                                               |
| Check the form              | each range                      | `LIMITS.systemParameters`, or 1 or more where the API gives none                        |
| Ask before saving           | each old value                  | the newest read before the question                                                     |
| Ask before saving           | each new value                  | the form                                                                                |
| Ask before saving           | setting names and units         | a new shared file in `features/settings/lib/`, which the page and the question both use |
| Ask before saving           | "within 20 seconds"             | the PUT description in the contract                                                     |
| Detect a colleague's change | the values the form opened with | the last read shown, save or reload                                                     |
| View change history         | the filter in the link          | the live API, from the record of the AC-15 test save. Unknown today                     |
| View change history         | who, when, before and after     | the Audit Log (spec 0020)                                                               |

**Key invariants**:

- A save always sends all ten values.
- Nothing is sent without a fresh read and a confirmed list of changes.
- A save is never repeated by the app.
- L1 < L2 < L3.

**Security model**: Platform portal only. The page needs
`SYSTEM_CONFIGURATION.read` and the form `SYSTEM_CONFIGURATION.write`. Both are
assumed. A Super Admin login cannot prove them, because it normally holds every
right, so the backend confirms them, or a test role with limited rights does.
The app hides controls for convenience, and the API is what enforces access.
Changes are recorded by the backend's audit log. No personal data is involved.

**Critical test scenarios**:

- Happy path: change two values, see both in the question with old and new
  values, confirm, and find them after a reload. Verifies **AC-2**, **AC-7**.
- Cancel the question: nothing is sent and the typed values stay. Verifies
  **AC-7**.
- Lower each timeout, lower the grace period, then set it to 0: the right
  warning shows each time, and raising them shows none. Verifies **AC-8**.
- A colleague saves first, then "Save anyway": the list shows their change being
  put back. Verifies **AC-9**.
- A colleague saves while the question is open: confirming sends nothing, and
  the admin is asked again with the new values. Verifies **AC-9**.
- The answer is lost after a real save: pressing Save again sends nothing and
  asks nothing. Verifies **AC-10**.
- A reader sees no controls, and a reader without Audit Log access sees no
  history link. Verifies **AC-13**, **AC-14**.

## Build plan

Tasks 1 to 4 are already built, on the mock API.

1. [x] The page, its five cards and the read only view, satisfies **AC-1**,
       **AC-2**, **AC-13**
2. [x] The real endpoints, ranges, missing values and failed states, satisfies
       **AC-3**, **AC-4**, **AC-5**, **AC-6**, **AC-11**, **AC-12**
3. [x] Safe saving: read again first, ask about a colleague's change, never send
       twice, satisfies **AC-9**, **AC-10**
4. [x] Move the setting names, units and order into the shared file, let
       `QuestionDialog` show a list, then ask before each save with the changes
       and warnings, and check again after, satisfies **AC-7**, **AC-8**,
       **AC-9**
5. [ ] Live pass with a Super Admin login: read, change Dashboard Refresh
       Interval by 1 minute and put it back, and note the event and entity the
       Audit Log records, satisfies **AC-15**
6. [ ] Add "View change history" with the confirmed filter, satisfies **AC-14**.
       If no filter shows only these settings, leave the link off and take AC-14
       back to the product owner. Never link to a broader list.

## Consequences

**Positive**:

- A typo has to get past a list of old and new values before it reaches anyone.
- There is one history for the whole platform, with nothing extra to keep in
  step.

**Negative / tradeoffs**:

- Every save takes one more click, even a harmless one.
- An admin who can change settings but cannot open the Audit Log cannot see who
  changed them last.
- The page itself does not show when a value last changed.
- For the tenant admin timeout, L2 and L3, a value out of range is only caught
  after sending.
- Two admins who both confirm within the same moment can still overwrite each
  other, because the API has no version check.

**Neutral**:

- `QuestionDialog` is shared, so task 4 must leave the other questions as they
  are.
- The fixed "Default policy" note can differ from the live values. That is
  meant: it describes what the platform ships with.

## Follow-up

- [ ] Ask the backend for the ranges of the tenant admin timeout, L2 and L3. Add
      them to `LIMITS` when they are known.
- [ ] Ask the backend to confirm the permissions of these endpoints, or try them
      with a limited test role, and to document their error codes.
- [ ] Regulatory & Compliance has real endpoints now, but its screen still uses
      sample data and spec 0018 is still assumed.
