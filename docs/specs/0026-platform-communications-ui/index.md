# 0026. Platform communications, announcements and notification templates

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins write to organisations from two platform areas. Announcements are
messages sent now or later to chosen tenants. Notification templates hold the
wording of the emails the platform sends by itself. Both are built and connected
to the API. This spec confirms that build and adds what it missed: a question
before a message goes out, a guard against sending it twice, and a clear sign of
which template is in use and which emails are not being sent at all.

## Requirements

**User stories**:

- As a Super Admin, I want to send, schedule or draft an announcement, so that
  the right organisations hear about changes at the right time.
- As a Super Admin, I want to see who a message will reach before it goes, and
  who it did reach after.
- As a Super Admin, I want to know which template an email uses, so that I do
  not change a live email by accident.
- As a platform admin who may only read, I want to see both areas without
  controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: A platform admin with `SYSTEM_CONFIGURATION.read` sees
  Communications in the sidebar and can open both areas. Nobody on the tenant
  portal can. An unknown announcement or template shows the not found page.
- **AC-2**: Announcements shows the API's own totals, then each announcement,
  ten to a page, under All, Sent, Scheduled and Draft tabs. Cancelled ones show
  under All only. A search box and filters for delivery and date written narrow
  the list.
- **AC-3**: Compose Announcement sends now, schedules for a day and half hour
  slot in Lagos time, or saves a draft. Each missing or wrong value is explained
  beside its box. A scheduled moment must be in the future. A draft needs only a
  title. If the server refuses, its message shows and what was typed stays.
- **AC-4** _(changed)_: An announcement's page shows its message, audience,
  delivery, status, dates and author. Once sent, it also shows how many
  organisations and how many admins it reached. A figure the API leaves out
  shows as a dash, never as 0.
- **AC-5**: A draft or scheduled announcement can be edited, and a scheduled one
  can be cancelled after a question. A sent or cancelled one offers neither.
  Saving a scheduled one as a draft takes it off the schedule.
- **AC-6** _(new)_: Send Now always asks first, for a new announcement and for a
  saved one. The question names the audience and the delivery method, and says
  it cannot be undone. When a name is not known (the list is denied, failed,
  still loading, or lacks it), the question gives a count and still lets the
  admin send. Cancel goes back to the form with everything kept. Scheduling and
  saving a draft do not ask.
- **AC-7** _(changed)_: When no answer comes back, the page says it could not
  confirm the save, and never sends again by itself. While sending or
  scheduling, any 5xx counts as no answer. A new announcement whose save got no
  answer is remembered, even after the form closes, until a new announcement
  saves or the app reloads. A refusal does not clear it, and a second lost save
  replaces it. Before the next new announcement is saved, the newest 100
  announcements are read. If one that is not cancelled has the same title,
  message, delivery and audience as the remembered save, the page names it and
  asks before going on. With several, it names the one written last. If that
  read fails, nothing is sent.
- **AC-8** _(changed)_: The plan picker lists every plan with a code, and marks
  archived ones. The tenant picker leaves out deactivated tenants, unless the
  announcement already names one, which then shows as deactivated. An admin who
  may not read plans or tenants is told which access they need.
- **AC-9**: Notification Templates shows each template with Preview and Edit,
  ten to a page, with one tab for each type and a filter for the date updated.
- **AC-10** _(new)_: The template in use for each type has an "In use" badge. It
  is the one updated last. When two share the latest time, or none has a time,
  no template of that type gets a badge. It stays switched off until the backend
  confirms the rule.
- **AC-11** _(new)_: A notice at the top of Notification Templates names every
  type that has no template, and says that email is not being sent. An admin who
  may write gets a link that opens the create form with that type chosen. The
  notice shows only once the templates have loaded, and also above the empty
  state.
- **AC-12** _(new)_: The create form warns when the chosen type already has a
  template. The edit form says when the open template is the one in use. That
  note, and the name of the template in use, stay switched off with the badge.
- **AC-13** _(new)_: Before a template is saved, the templates are read again.
  If the read fails, nothing is saved. A question opens, says what will change,
  and goes back to the form on Cancel, when:
    - a new template is created for a type that already has one
    - a change of type leaves the old type with no template
    - an edit puts this template in place of another one in use, or takes the
      one in use away from its old type (switched off with the badge)

    When a tie or a missing time leaves it unclear which one is in use, the
    question still opens and names no other template. Editing the one in use
    without changing its type saves with no question. So does changing the type
    of a spare one, as far as its old type goes. If creating a template got no
    answer, an identical one found by this read counts as already saved.

- **AC-14**: Creating or editing a template refuses any merge field (a
  placeholder the server fills in) except `{{organization_name}}` and
  `{{renewal_date}}`. The plus button puts one at the cursor in the subject or
  the body, whichever was used last.
- **AC-15**: Previewing a saved template shows the API's own example values. The
  form previews text that is not saved with "Bright Care" and "31 January 2027".
- **AC-16**: Before an edit or a cancel, the record is read again. If someone
  else changed it, the admin chooses to reload or save anyway. If it was sent or
  cancelled, only Reload is offered. If it already holds this exact save, it
  counts as saved. If the read fails, nothing is sent.
- **AC-17**: Without `SYSTEM_CONFIGURATION.write`, no write control shows, and
  the create and edit pages do not open.
- **AC-18**: Loading, error, access denied and empty each have their own state.
  With no records, the Figma empty state shows.

Out of scope: how the server sends emails and in app messages, who read a
message, rich text, attachments, and deleting a template (the API cannot).

## Decision

**Chosen option**: Option 2: Keep the built design and close its gaps

Keep both areas as the Figma and the API have them, and make every action that
reaches tenants say what it will do first.

**Exact wording** (new text):

| Where                             | Text                                                                                                                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Send question, title              | "Send this announcement now?"                                                                                                                                                                                    |
| Send question, text               | "It goes to the active admins of {audience} by {delivery}. This cannot be undone."                                                                                                                               |
| `{audience}`                      | "all tenants", "tenants on Enterprise, Pro and Starter", "Bright Care" for one tenant, or "3 chosen tenants". Plans with a name missing: "tenants on 2 chosen plans". One tenant with no name: "1 chosen tenant" |
| `{delivery}`                      | "in app message", "email", or "in app message and email"                                                                                                                                                         |
| Send question, buttons            | "Cancel" and "Send Now"                                                                                                                                                                                          |
| Possible repeat, title            | "This may have been saved already"                                                                                                                                                                               |
| Possible repeat, text             | "{reference} has the same title, message, delivery and audience, and its status is {status}. Going on makes a second one."                                                                                       |
| Possible repeat, buttons          | "Close the form" and "Go on anyway". Escape goes back to the form with everything kept                                                                                                                           |
| Reach fields                      | "Organisations reached" and "Admins reached"                                                                                                                                                                     |
| Archived plan, deactivated tenant | The name followed by "(Archived)" or "(Deactivated)"                                                                                                                                                             |
| Missing types notice              | "No email is sent for {types}, because there is no template." with "Create {type} template" for each                                                                                                             |
| Create form warning               | "{name} is in use for this type. Creating this template replaces it." With the switch off, or no badge: "This type already has a template. The new one will be used in its place."                               |
| Edit form note                    | "This template is in use. Your changes apply to the next email."                                                                                                                                                 |
| Replace question, title           | "Replace the template in use?"                                                                                                                                                                                   |
| Replace question, text            | "{type} emails will use {this name} in place of {other name}." With the switch off, or a tie: "{type} emails will use {this name} from now on."                                                                  |
| Old type falls back               | "{old type} emails will use {other name}." On a tie: "{old type} emails will use another {old type} template."                                                                                                   |
| Old type left with none           | "{old type} emails will stop, because no other template has that type."                                                                                                                                          |
| Replace question, buttons         | "Cancel" and "Save and use it"                                                                                                                                                                                   |
| Only the old type changes         | The title is "Change which emails are sent?" and the buttons are "Cancel" and "Save anyway"                                                                                                                      |
| Both types change                 | The replace question, with the line for the old type after its own                                                                                                                                               |

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the server owns the data. There is nothing to migrate.

- **Announcement**: `id`, `reference`, `title`, `status` and `createdAt` are
  always sent. `body`, `delivery`, `audience`, `scheduledFor`, `sentAt`,
  `organisationsReached`, `adminsReached` and the author can be empty.
  `audienceIds` holds plan codes for PLANS and organisation ids for TENANTS.
- **Template**: `id`, `type` and `name` are always sent. `subject`, `body`,
  `updatedByName` and `updatedAt` can be empty. Many templates can share a type.
  The server uses the newest one, and sends nothing without one.

**State transitions** (announcement):

- DRAFT to SCHEDULED, SENT, or DRAFT again, by an edit
- SCHEDULED to SENT by itself at its time, or by an edit to SCHEDULED, SENT or
  DRAFT
- SCHEDULED to CANCELLED by Cancel
- SENT and CANCELLED are final

**API surface** (all under `/api/v1/admin/sys`, the `announcements` mock group):

| Endpoint                               | Method | Key inputs                                                         | Key outputs             | Auth  | Key errors                |
| -------------------------------------- | ------ | ------------------------------------------------------------------ | ----------------------- | ----- | ------------------------- |
| `/announcements`                       | GET    | `status`, `search`, `page`, `size`                                 | a page of announcements | read  | 403                       |
| `/announcements/summary`               | GET    | none                                                               | total, sent, scheduled  | read  | 403                       |
| `/announcements/{id}`                  | GET    | id                                                                 | announcement            | read  | 404 (assumed)             |
| `/announcements`                       | POST   | title, body, delivery, audience, audienceIds, action, scheduledFor | announcement            | write | 400                       |
| `/announcements/{id}`                  | PUT    | the same                                                           | announcement            | write | 400, 409 `NOT_EDITABLE`   |
| `/announcements/{id}/send`             | POST   | id                                                                 | announcement            | write | 409                       |
| `/announcements/{id}/cancel`           | POST   | id                                                                 | announcement            | write | 409 (assumed)             |
| `/notification-templates`              | GET    | `type`                                                             | every template          | read  | 403                       |
| `/notification-templates/{id}`         | GET    | id                                                                 | template                | read  | 404 (assumed)             |
| `/notification-templates`              | POST   | type, name, subject, body                                          | template                | write | 400 `UNKNOWN_MERGE_FIELD` |
| `/notification-templates/{id}`         | PUT    | the same                                                           | template                | write | 400 `UNKNOWN_MERGE_FIELD` |
| `/notification-templates/{id}/preview` | GET    | id                                                                 | filled subject and body | read  | 404 (assumed)             |

Sending a saved announcement with nothing changed uses `/send`. With changes,
one PUT with `action` SEND saves and sends it.

**Value sourcing**:

| Action                       | Value                                 | Source                                                                                                                            |
| ---------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Show the cards               | total, sent, scheduled                | `/announcements/summary`                                                                                                          |
| Filter by delivery or date   | matching rows, pages                  | every page of `/announcements` for that tab and search, filtered in the browser on `delivery` and `createdAt`                     |
| Table timestamp, date filter | the day written                       | `createdAt`, in Lagos time                                                                                                        |
| Schedule                     | `scheduledFor`                        | the chosen day and slot, read as Lagos time (UTC+1 all year)                                                                      |
| Send question                | audience names, count, delivery       | the form's own values. Names come from the plan list or the tenant directory, and a count of `audienceIds` when a name is missing |
| Show reach                   | organisations and admins reached      | `organisationsReached` and `adminsReached` on the announcement                                                                    |
| Find a possible repeat       | what to look for                      | the input of the last new announcement that got no answer, held in memory above the form                                          |
| Find a possible repeat       | what to compare with                  | `/announcements` with status ALL, page 0, size 100. Newest first is assumed. The last written is the latest `createdAt`           |
| Plan picker                  | code, name, archived                  | `/sys/plans` (`code`, `name`, `status`)                                                                                           |
| Tenant picker                | id, name, deactivated                 | every page of `/sys/tenants/directory` (`id`, `name`, `status`)                                                                   |
| "In use" badge               | the template in use for a type        | the latest `updatedAt` among templates of that type. Assumed until the backend confirms it                                        |
| Missing types notice         | types with no template                | the four types in the contract, less those in `/notification-templates`                                                           |
| Replace question             | what becomes live, and for which type | a fresh `/notification-templates`. The saved template counts as the newest of its type                                            |
| Create again after no answer | whether it was already saved          | the same read: a template with the same type, name, subject and body                                                              |
| Badge, notes, edit question  | on or off                             | one constant in `features/notification-templates/types.ts`, off until the backend confirms the rule                               |
| Create form                  | the type chosen by the notice's link  | `?type=` in the URL. An unknown value is ignored                                                                                  |
| Preview a saved template     | filled subject and body               | `/preview`                                                                                                                        |
| Preview text not saved       | example values                        | `MERGE_FIELDS` in `mergeFields.ts`                                                                                                |

**Key invariants**:

- Nothing is sent to tenants without a question or a schedule.
- A save that got no answer is never sent again without the admin choosing it.
- The badge is never shown on a guess between two templates.
- What is true under either meaning of "newest" ships now: the missing types
  notice, the question on creating a second template, and the warning that an
  email will stop.
- The order for Send Now is: check the form, ask, look for a repeat if a new
  announcement was lost, read the record again if it is an edit, then send.
- The order for a template is: check the form, read the templates, ask if the
  live one changes, read the record again if it is an edit, then save.

**Security model**: platform portal only. Reading needs
`SYSTEM_CONFIGURATION.read` and every write needs `SYSTEM_CONFIGURATION.write`.
A custom platform role with those permissions gets in too. The plan picker also
needs `SUBSCRIPTION_BILLING.read`, and the tenant picker
`TENANT_MANAGEMENT.read`. The server checks each one; the screens only hide what
would be refused. No patient data belongs here.

**Critical test scenarios**:

- Failure case: the answer is lost, the form is closed and opened again, and the
  check still runs, verifies **AC-7**
- Happy path: compose for one tenant, confirm, and see it sent, verifies
  **AC-3**, **AC-6**
- Failure case: the answer is lost, the message did go out, and a second press
  asks first, verifies **AC-7**
- Failure case: changing the type of the only Suspension template warns that
  suspension emails stop, verifies **AC-13**
- Edge case: two templates with the same updated time show no badge, verifies
  **AC-10**
- Permission: a reader sees the missing types notice with no link, verifies
  **AC-11**, **AC-17**

## Build plan

The thread through every layer is already built, so what is left thickens it one
strand at a time. Riskiest first.

1. [x] Calls, queries, types and the mock `announcements` group, satisfies
       **AC-2**, **AC-9**, **AC-18**
2. [x] The announcements list, its filters and search, satisfies **AC-1**,
       **AC-2**, **AC-17**, **AC-18**
3. [x] Compose, edit, schedule, send and cancel, satisfies **AC-3**, **AC-5**,
       **AC-16**, and **AC-7** except the repeat check and the scheduling rule
4. [x] The announcement's page, satisfies **AC-1**, and **AC-4** except reach
5. [x] The templates list, form and previews, satisfies **AC-9**, **AC-14**,
       **AC-15**, **AC-16**
6. [x] Ask before Send Now, satisfies **AC-6**
7. [x] Remember a new announcement that got no answer above the form, look for a
       repeat before the next one, and count any 5xx as no answer while
       scheduling too, satisfies **AC-7**
8. [x] One helper that works out the template in use for each type and what a
       save would change, beside its tests, with the switch for the unconfirmed
       rule, satisfies **AC-10**, **AC-13**
9. [x] The badge, the missing types notice and its link to the create form,
       satisfies **AC-10**, **AC-11**
10. [x] The notes on both template forms, the replace question, and the check
        for a template already created, satisfies **AC-12**, **AC-13**
11. [x] Organisations and admins reached on the announcement's page, satisfies
        **AC-4**
12. [x] Leave deactivated tenants out of the picker, and mark archived plans,
        satisfies **AC-8**
13. [ ] Write `verify.md` for every criterion, and try both areas on the live
        API with a Super Admin login, sending only to a test tenant, satisfies
        **AC-1** to **AC-18**

## Consequences

**Positive**:

- A message cannot reach every tenant by one wrong click.
- An admin can see which emails are not being sent, and which template is live
  once the switch is on.
- Everything can be built now. Only what rests on the unconfirmed rule stays
  switched off.

**Negative / tradeoffs**:

- Send Now takes one more click than the Figma draws.
- The "In use" badge, its notes and the question on edits stay hidden until the
  backend confirms its rule. Until then an edit can switch the live email with
  no warning. If "newest" means created, the API sends no created date to work
  it out with.
- A filter by delivery or date reads every announcement. That is fine for a few
  hundred, and slows down after that.
- The repeat check reads only the newest 100, and runs in the browser. It lowers
  the risk of a double send but cannot remove it.
- The tenant picker reads every tenant. That suits hundreds, not thousands.
- A template cannot be deleted, so old ones stay in the list.

**Neutral**:

- Cancelled announcements have no tab, as drawn.
- Search looks at whatever the API decides. The box says "Search by title".
- Title and body limits are guesses, marked `// ASSUMED:` in the code.

## Follow-up

Before release:

- [ ] Ask the backend whether the newest template means created last or updated
      last. If updated, turn the switch on (**AC-10**, **AC-12**, **AC-13**). If
      created, ask for an "in use" flag and keep it off.
- [ ] Ask the backend whether `/announcements` comes newest first. The repeat
      check (**AC-7**) relies on it.
- [ ] Ask the backend whether a draft may leave out the message, delivery and
      audience. The contract marks them required.

Later:

- [ ] Ask the backend to filter announcements by delivery and date, then drop
      the full read.
- [ ] Ask the backend for a request key, so the server itself refuses a repeated
      send.
- [ ] Ask the backend for the title, subject and body limits, and the codes
      marked `// ASSUMED:`.
