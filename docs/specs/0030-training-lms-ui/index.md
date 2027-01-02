# 0030. Training & LMS for an organisation

**Date**: 2027-01-02 (first recorded 2026-12-30 as an assumed decision)
**Status**: In Progress

## Summary

An organisation's admins create training courses, publish them to staff types,
and see which carers are up to date. The screens were built on made up data.
This spec connects them to the 13 training endpoints that now exist. Where the
Figma and the API disagree, the page follows the API: a video is a link, a
document is typed reading text, and every course ends with an assessment.

## Requirements

**User stories**:

- As a training lead, I want to build a course and publish it to the staff types
  that need it, so that carers are assigned without more work.
- As a training lead, I want to see who is overdue or about to expire, so that I
  can remind them or start their renewal.
- As an admin who may only read, I want to see courses and records without
  controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: LMS course and Training matrix open only on the tenant portal, for
  admins with `TRAINING_LMS.read`. Without `TRAINING_LMS.write` no action shows,
  and the create and edit pages are refused.
- **AC-2** _(changed)_: The course list shows three figures from the API (Total
  courses, Active in matrix, Draft courses) and five courses to a page. Status
  tabs, one staff type and a search combine, and each change goes back to the
  first page. The content type filter is gone.
- **AC-3** _(changed)_: A course holds any number of materials, in an order the
  admin sets. Each needs a title and either an https video link or typed reading
  text before it can be added. Minutes are optional, a whole number from 1.
  Materials can be added, edited, moved and removed.
- **AC-4** _(changed)_: A question has a prompt, two to four different answer
  options and exactly one right answer. An empty option must be filled in or
  removed. There is no question type and no assessment title.
- **AC-5** _(changed)_: A draft needs only a name. Publishing needs a name, a
  description, a staff type, a material, a question, a pass mark (1 to 100) and
  attempts (1 to 10). On the form each problem shows beside its field. On the
  course page one notice lists what is missing. Nothing is sent either way. If
  the server refuses, its own message shows, above the form's buttons or as a
  toast on the course page.
- **AC-6** _(changed)_: Validity is 6, 12, 24 or 36 months, or "Does not
  expire". A new course starts with nothing chosen, and needs a choice before it
  is published. A saved course with no validity always reads "Does not expire",
  because the API stores both the same way. A saved course with another number
  keeps it as an extra choice.
- **AC-7** _(new)_: Every publish of a draft asks first, from the form and from
  the course page. The question names the staff types, the validity, the 30 day
  due date, and that carers are told. Saving an Active course asks only when a
  staff type was added, since that may assign and tell more carers.
- **AC-8** _(new)_: Saving an Active course passes the same checks as a publish,
  sends `publish: true`, and it stays Active. Saving never drops a material,
  question, staff type or id the admin did not remove. A saved value outside the
  form's limits (a fifth option, an `http:` link) is kept, and blocks a save
  only once the admin edits that item.
- **AC-9** _(changed)_: Archive asks first and says it cannot be undone here. An
  Archived course is read only, and its edit link leads back to its page. There
  is no Restore.
- **AC-10** _(new)_: An edit first reads the course again. If someone else
  changed its content, the admin chooses to reload or save anyway. If its status
  changed, only reload is offered. If that read fails, nothing is sent. Publish
  and Archive on the course page also read first, and stop if the status has
  moved. Publish stops too if the content or staff types changed since the
  question was shown.
- **AC-11** _(new)_: After a lost answer nothing is sent again by itself, and
  what was typed stays. Any 5xx counts as lost for a create, an edit, a publish
  or an archive. After a lost create, the next try with either button first
  looks for a course with the same name, and asks before making another. If that
  search fails, nothing is sent. Leaving the page forgets this check.
- **AC-12** _(changed)_: The matrix shows four figures from the API and six
  carers to a page, with tabs for All, Fully compliant, Overdue, Expiring and In
  progress, one staff type, and a search.
- **AC-13** _(changed)_: Export CSV downloads the server's file for the tab,
  staff type and search on screen. Every page is in it.
- **AC-14** _(changed)_: A carer's page shows the server's compliance figures, a
  transcript for each required course with all six statuses, and the audit log.
  Export there downloads that carer's transcripts.
- **AC-15** _(changed)_: The reminder card shows when a course is Overdue,
  Expired, Expiring, In progress or Not started. It needs a channel (email, in
  app or both) and a message. Sending clears it and adds to the audit log.
- **AC-16** _(new)_: "Start renewal" shows on Expiring and Expired courses that
  have a course id. It asks first, and says the old attempt is cleared. If the
  status has moved, or the server answers 409, the page says the course can no
  longer be renewed and shows the newest record.
- **AC-17** _(new)_: Each part of a page has its own loading, error and empty
  state. A failed refresh keeps what is on screen. An unknown course or carer
  shows the not found page. A value the API leaves out is never shown as 0.
- **AC-18** _(new)_: The module has been tried on the live API with a tenant
  login on a test organisation, including an edit to an Active course that shows
  carers are not assigned or told again.

Out of scope: file uploads, several right answers, restoring a course, filtering
by several staff types or by content type, and the carer app itself.

## Decision

**Chosen option**: Option 1: fit the screens to the API as it is

Keep the built pages and their layout, connect them to the 13 endpoints, and
change what the API cannot hold.

**Implementation skills**: `tanstack-query` and `msw`, both installed for the
whole machine, not in this repo.

**Exact wording** (new or changed text):

| Where                              | Text                                                                                                                                                                        |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Material kinds                     | "Video", "Reading"                                                                                                                                                          |
| Video field                        | "Video link". Error: "Enter a link that starts with https://"                                                                                                               |
| Course form, supporting            | "Add the course details, videos and reading, build the assessment, and choose who must take it."                                                                            |
| Validity, no expiry                | "Does not expire"                                                                                                                                                           |
| Publish question                   | "Publish course?" / "{name} will be assigned to every active {staff types}, due in 30 days. Certificate: {validity}. They will be told now, and this cannot be taken back." |
| Archive question                   | "Archive course?" / "{name} leaves the carer app and the matrix. You cannot undo this here."                                                                                |
| Renewal question                   | "Start renewal?" / "{carer}'s last attempt at {course} will be cleared so they can take it again."                                                                          |
| Renewal no longer possible         | "This course can no longer be renewed" / "The page now shows the newest record."                                                                                            |
| Lost create                        | "We could not confirm this course was saved." / "Check the course list before trying again."                                                                                |
| Same name found                    | "A course with this name already exists" / "Your last try may have worked. Open it, or create another?"                                                                     |
| Refused or unfinished, course page | "Finish this course first" / "It still needs {what is missing}."                                                                                                            |
| Changed since the question         | "This course was changed by {who}" / "Nothing was published. Check the newest version and try again."                                                                       |
| Active save, staff type added      | "Assign to more carers?" / "Carers of {added staff types} may be assigned this course and told now."                                                                        |
| Already moved                      | "Already published by {who}", "Already archived by {who}"                                                                                                                   |
| Transcript statuses                | "Completed", "Expiring", "Expired", "Overdue", "In progress", "Not started"                                                                                                 |
| Third matrix figure                | "Expiring soon". It said "within 30 days", which the API does not state                                                                                                     |
| No compliance figure               | "No required courses"                                                                                                                                                       |
| Reminder, supporting               | "Send a message to {carer}". The API does not send an email address                                                                                                         |

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing, so there is no migration. Types come
from the contract through `Domain` and `Input`, in `features/training/types.ts`.

| Record          | Key fields                                                                                                                                                                              | May be empty                        |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `CourseRow`     | `id`, `name`, `description`, `contentTypes`, `staffTypes` (`id`, `name`), `passMark`, `status`, `validityMonths`, `createdAt`                                                           | `description`, `validityMonths`     |
| `CourseDetail`  | as `CourseRow`, plus `maxAttempts`, `assignedCarers`, `completedCarers`, `completionRate`, `materials`, `questions`, `history`                                                          | the two above, `completionRate`     |
| `Material`      | `id`, `title`, `type` (`VIDEO`, `TEXT`), `minutes`, `videoUrl`, `body`                                                                                                                  | all but `title` and `type`          |
| `Question`      | `id`, `prompt`, `options`, `correctIndex` (0 is the first)                                                                                                                              | `id`                                |
| `Activity`      | `id`, `event`, `note`, `actorName`, `at`                                                                                                                                                | `note`, `actorName`                 |
| `CourseInput`   | `name`, `description`, `validityMonths`, `staffTypeIds`, `materials`, `passMark`, `maxAttempts`, `questions`, `publish`                                                                 | all but `name`                      |
| `CourseSummary` | `total`, `activeInMatrix`, `draft`, `archived`                                                                                                                                          | none                                |
| `MatrixRow`     | `carerId`, `carerName`, `avatarUrl`, `staffTypeName`, `required`, `completed`, `overdue`, `expiring`, `compliancePercent`, `status` (`COMPLIANT`, `OVERDUE`, `EXPIRING`, `IN_PROGRESS`) | the first four, `compliancePercent` |
| `MatrixDetail`  | `carer` (a `MatrixRow`), `courses` (`Transcript`), `history`                                                                                                                            | `carer`                             |
| `Transcript`    | `courseId`, `courseName`, `completedAt`, `expiresOn`, `dueOn`, `status` (`COMPLETED`, `EXPIRING`, `EXPIRED`, `OVERDUE`, `IN_PROGRESS`, `NOT_STARTED`)                                   | all but `status`                    |
| `MatrixSummary` | `overallCompliance`, `overdue`, `expiringSoon`, `requiredCourses`                                                                                                                       | `overallCompliance`                 |
| `ReminderInput` | `channels` (`EMAIL`, `IN_APP`), `message`                                                                                                                                               | none                                |

**State transitions**: Draft → Active (publish) → Archived (archive). Archived
is the end. Archive shows on Active courses only.

**API surface** (all under `/api/v1/admin/tenant/training`, bearer token):

| Endpoint                                     | Method | Input                                                  | Output               | Permission           | Key errors                                              |
| -------------------------------------------- | ------ | ------------------------------------------------------ | -------------------- | -------------------- | ------------------------------------------------------- |
| `/courses`                                   | GET    | `status`, `search`, `staffTypeId`, `page`, `size`      | page of `CourseRow`  | `TRAINING_LMS.read`  | 401, 403                                                |
| `/courses/summary`                           | GET    | none                                                   | `CourseSummary`      | `TRAINING_LMS.read`  | 401, 403                                                |
| `/courses/{id}`                              | GET    | none                                                   | `CourseDetail`       | `TRAINING_LMS.read`  | 401, 403, 404                                           |
| `/courses`                                   | POST   | `CourseInput`                                          | `CourseDetail` (201) | `TRAINING_LMS.write` | 400, 403, 422, `MATERIAL_REQUIRED`, `QUESTION_REQUIRED` |
| `/courses/{id}`                              | PUT    | `CourseInput`, whole course, each material with its id | `CourseDetail`       | `TRAINING_LMS.write` | as create, plus 404                                     |
| `/courses/{id}/publish`                      | POST   | none                                                   | `CourseDetail`       | `TRAINING_LMS.write` | 403, 404, 409, `MATERIAL_REQUIRED`, `QUESTION_REQUIRED` |
| `/courses/{id}/archive`                      | POST   | none                                                   | `CourseDetail`       | `TRAINING_LMS.write` | 403, 404, 409                                           |
| `/matrix`                                    | GET    | `status`, `search`, `staffTypeId`, `page`, `size`      | page of `MatrixRow`  | `TRAINING_LMS.read`  | 401, 403                                                |
| `/matrix/summary`                            | GET    | none                                                   | `MatrixSummary`      | `TRAINING_LMS.read`  | 401, 403                                                |
| `/matrix/export`                             | GET    | as `/matrix`, without `page` and `size`                | CSV file             | `TRAINING_LMS.read`  | 401, 403                                                |
| `/matrix/{carerId}`                          | GET    | none                                                   | `MatrixDetail`       | `TRAINING_LMS.read`  | 401, 403, 404                                           |
| `/matrix/{carerId}/reminder`                 | POST   | `ReminderInput`                                        | `MatrixDetail`       | `TRAINING_LMS.write` | 400, 403, 404                                           |
| `/matrix/{carerId}/courses/{courseId}/renew` | POST   | none                                                   | `MatrixDetail`       | `TRAINING_LMS.write` | 403, 404, 409 `NOT_EXPIRING`                            |

Staff types come from `/api/v1/admin/tenant/options/staff-types`, which already
serves Staff Management. The contract names the three error codes and the
permissions. Every other error status is assumed. `page` counts from 0.

**How it behaves**:

- Lists reuse `ClinicalList`, `useTableSearch` and `RefreshNotice`, as spec 0013
  does. The matrix keeps its cards and follows the same rules. A filter on All
  is left out of the request. Search text stays out of the address bar.
- The form shows one ordered list of materials in place of the content type
  boxes, and the assessment is always there. A side sheet adds or edits one
  material. Move up and Move down buttons set the order, not dragging.
- Pass mark starts at 80 and attempts at 3, the API's own defaults. A draft that
  leaves either empty does not send it. A draft still checks any pass mark or
  attempts that were typed.
- Publish from the form sends one request with `publish: true`. Publish on the
  course page uses the publish endpoint, after checking AC-5 against the course.
- Create goes through `sendOnce`, and an edit through `checkClash` then
  `sendOnce`. In `checkClash`, a changed status always answers `reload`. Publish
  and Archive go through `decide`, and Publish runs the AC-5 checks again on the
  course it just read.
- These pass `money: true`, the existing option that counts any 5xx as lost.
  They wait up to 2 minutes, because a publish assigns and tells many carers.
- Start renewal does not use `decide`, whose fixed wording does not fit. It
  reads the record, then sends through `sendOnce`, and handles a 409 itself. A
  lost answer on a renewal or a reminder uses the usual message and reads the
  record again.
- Changing a material's kind keeps its id, and sends only the link or the text
  that fits the new kind.
- After a write, the answer replaces the cached record, and the lists and
  figures are read again.
- The matrix export waits up to 2 minutes, as other file downloads do.
- `features/training/stubs/` and `UploadField` are deleted with their tests.

**Value sourcing**:

| Action            | Value                                   | Source                                                                                                                                                                                                              |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Course list       | Three figures                           | `total`, `activeInMatrix`, `draft` from `/courses/summary`                                                                                                                                                          |
| Course list       | Rows, pages, order, what search matches | The server                                                                                                                                                                                                          |
| Course list       | Content chips                           | `contentTypes`: `VIDEO` reads "Video", `TEXT` reads "Reading". Any other word is made readable with `humanizeEnum`                                                                                                  |
| Both lists        | Staff type filter options               | `/options/staff-types`, active ones only                                                                                                                                                                            |
| Form              | Staff type choices                      | The same list, plus any type already on the course that is no longer active                                                                                                                                         |
| Any course        | Staff type chips                        | `staffTypes[].name`. "All staff types" is no longer used                                                                                                                                                            |
| Form              | Material and question ids               | The API's `id`, sent back unchanged. A new one is sent without an id, and its row key in the browser is never sent                                                                                                  |
| Form              | `correctIndex`                          | The place of the chosen option after empty options are removed                                                                                                                                                      |
| Save              | `publish`                               | `false` for Save as Draft, `true` for a publish and for any save of an Active course. ASSUMED: `true` on an Active course changes nothing else                                                                      |
| Publish ask       | Staff types, 30 days                    | The form's or the course's staff types. 30 days is fixed text from the contract                                                                                                                                     |
| Course page       | Assigned carers, completion rate        | `assignedCarers` and `completionRate`. An empty rate reads "No completions yet"                                                                                                                                     |
| All pages         | Percentages                             | ASSUMED: 0 to 100, as in Finance and Reports, so divided by 100 for `formatPercent`. The live pass checks it                                                                                                        |
| Edit              | Whether someone else changed it         | The course read now against the one the form opened with: every field in `CourseInput`, and the status                                                                                                              |
| Already moved     | Who did it                              | The newest `history` entry's `actorName`, else "someone else" (`decidedBy`)                                                                                                                                         |
| Lost create       | A course with the same name             | `/courses?search={name}` with no status and `size` 100, then an exact match in the browser, ignoring case and outer spaces. "Open it" goes to the newest by `createdAt`                                             |
| Course page       | Each material                           | `title`, its kind, and `minutes` when sent. A video has "Open video" when its link is https, else "Link cannot be opened". A reading opens its `body` in place, as plain text. No "Uploaded" badge and no file size |
| Course page       | Content items                           | The number of `materials`. The assessment is not counted                                                                                                                                                            |
| Course page       | Assessment                              | `passMark`, `maxAttempts` and `questions`. The sheet names the course, since an assessment has no title                                                                                                             |
| Form, publish ask | Validity                                | `validityMonths`, where empty reads "Does not expire"                                                                                                                                                               |
| Matrix            | Four figures                            | `overallCompliance`, `overdue`, `expiringSoon`, `requiredCourses`. The old supporting lines go, because the API sends nothing for them                                                                              |
| Matrix card       | Badges                                  | `expiring` and `overdue` counts when above 0, else `status`: "Fully compliant" or "In progress"                                                                                                                     |
| Matrix card       | Compliance rate, courses                | `compliancePercent`, `completed` and `required`. Never worked out in the browser                                                                                                                                    |
| Matrix card       | Missing name or id                      | "Name not recorded". Without `carerId` the card is not a link                                                                                                                                                       |
| Carer page        | Dates on a transcript                   | Completed: `completedAt`. Expiring and Expired: `expiresOn`. Overdue, In progress and Not started: `dueOn`. A missing date reads "Not recorded"                                                                     |
| Carer page        | Days overdue                            | `dueOn` against today in Nigerian time (`toIsoDate`)                                                                                                                                                                |
| Carer page        | Missing values                          | Without `carer`: "Name not recorded", and no compliance card. An empty `compliancePercent`: "No required courses" and no bar. An empty `staffTypeName` or `courseName`: "Not recorded"                              |
| Carer page        | Export                                  | Built in the browser from the transcripts on the page. File: `training-record.csv`                                                                                                                                  |
| Matrix export     | File name                               | `training-matrix.csv`                                                                                                                                                                                               |
| Audit logs        | Event, who, when, note                  | `event` (made readable), `actorName`, `at`, `note`, newest first                                                                                                                                                    |

**Key invariants**:

- A draft is published only after a question is confirmed.
- Every press sends at most one write.
- An edit sends the whole course, so anything the form does not understand is
  carried through unchanged.
- An Active course is never sent `publish: false`, even when it was a draft when
  the form opened.
- An export never silently ignores a filter on screen.

**Security model**: tenant portal only, under NDPR, because training records are
staff personal data. The server limits every record to the caller's organisation
and checks the permission again. A video link opens only if it starts with
`https://`, in a new tab, with no access back to this page. Reading text shows
as plain text, never as HTML. Carer names and search text stay out of the
address bar, file names and logs. The server's `history` is the audit record.
Readers can see the right answers, because the API sends them.

**Accessibility**: moving a material announces its new place and keeps focus on
the button. Each row button names its material or course. Dialogs return focus
to where they opened.

**Configuration required**: no new variable. `NEXT_PUBLIC_API_REAL` gains a
`training` group for `/api/v1/admin/tenant/training`, with mock handlers built
on `tenantGroup`.

**Critical test scenarios**:

- Create with two videos and a reading, move one up, publish: one question, one
  request with the right order, verifies **AC-3**, **AC-5**, **AC-7**
- Save a draft with only a name, verifies **AC-5**
- Edit an Active course's name: every id goes back and `publish` is true,
  verifies **AC-8**
- A course with an 18 month validity and an inactive staff type keeps both after
  an edit, verifies **AC-6**, **AC-8**
- A colleague edits first, then archives first, verifies **AC-9**, **AC-10**
- A create gets no answer: one request, the form is kept, and the next press
  finds the course and asks, verifies **AC-11**
- A `javascript:` or `http:` link is refused, verifies **AC-3**
- Filter, search and export the matrix: the request carries all three and no
  page, verifies **AC-12**, **AC-13**
- Renew answers 409 `NOT_EXPIRING` while the record still reads Expired: the
  spec's wording and the newest record show, verifies **AC-16**
- A colleague publishes a draft while it is being edited: only reload is
  offered, verifies **AC-8**, **AC-10**
- Publish answers 500: it counts as lost, and nothing is sent again, verifies
  **AC-11**
- The server refuses a publish from the course page: its message shows, verifies
  **AC-5**
- A draft saved with no validity reopens as "Does not expire", and the publish
  question says so, verifies **AC-6**, **AC-7**
- A carer with no required courses shows no 0%, verifies **AC-17**
- A reader sees no action and is refused the create page, verifies **AC-1**

## Build plan

Tracer Bullet: one real list from the API to the page first, then one strand at
a time. Steps marked _(built)_ are done.

1. _(built)_ All screens, the sidebar group and the route permissions, on stub
   data, satisfies **AC-1**
2. _(built)_ Add the types with their contract tests, the `training` group, its
   mock handlers, and the API and query files. Show the course list and figures
   from the API, satisfies **AC-2**, **AC-17**
3. _(built)_ Connect the course page, with Publish and Archive, satisfies
   **AC-7**, **AC-9**, **AC-10**, **AC-17**
4. _(built)_ Rebuild the form's content: ordered materials, single answer
   questions, validity and live staff types, satisfies **AC-3**, **AC-4**,
   **AC-5**, **AC-6**
5. _(built)_ Connect create and edit, with the publish question, the check for
   someone else's change and the lost create, satisfies **AC-7**, **AC-8**,
   **AC-10**, **AC-11**
6. _(built)_ Connect the matrix figures, cards, filters and export, satisfies
   **AC-12**, **AC-13**, **AC-17**
7. _(built)_ Connect the carer page with reminders and renewals, satisfies
   **AC-14**, **AC-15**, **AC-16**, **AC-17**
8. _(built)_ Delete the stubs and the upload field, satisfies **AC-2** to
   **AC-16**
9. Try every read and write on the live API with a tenant login, on a test
   organisation, satisfies **AC-18**

## Consequences

**Positive**:

- Courses, records and figures are real, and nothing in the build waits for the
  backend.
- Renewals and search come with the API at little cost.

**Negative / tradeoffs**:

- The course form no longer matches the Figma's upload boxes.
- Organisations must host videos elsewhere, and paste documents in as text.
- An archived course must be made again by hand.
- A course without an assessment cannot be published.
- Two guesses (the percentage scale, and `publish: true` on an Active course)
  are caught only by the live pass.

**Neutral**:

- Courses made on the old stub data disappear. None of it was ever saved.

## Follow-up

Questions for the backend team. The first three should hold up release:

- [ ] Does saving an Active course with `publish: true` assign or tell carers
      again? What does `false` do to it?
- [ ] Are the percentages 0 to 100?
- [ ] Does a new staff type on an Active course assign it to those carers?
- [ ] What are the length limits for names, descriptions, reading text, prompts
      and reminder messages? The contract has none
- [ ] Can an Expired course be renewed, or only an Expiring one?
- [ ] How many days ahead does "expiring" mean?
- [ ] Which fields does each search match, and which error statuses can each
      endpoint return?
