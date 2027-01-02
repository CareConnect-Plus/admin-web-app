# 0032. Organization profile, an organisation's own page

**Date**: 2027-01-02 **Status**: In Progress

## Summary

A tenant admin can see their organisation's record and plan on one page. The
page is built and reads the live API, but the API sends only 4 of the values the
Figma draws. This spec confirms that build, adds a notice that explains the gaps
and a line that says who can correct the details, and lists exactly what the
backend must add. You can release the page now. The missing details and the
photo follow as two later slices.

## Requirements

**User stories**:

- As a tenant admin, I want to see how CareConnect has my organisation on
  record, so that I can spot a mistake and know who can fix it.
- As a tenant admin, I want to see how close we are to our plan's limits, so
  that I can plan before we reach them.
- As a tenant admin, I want our own photo on the portal, so that my team
  recognises it.

**Acceptance criteria** (_built_ is done, _to build_ needs nothing from the
backend, _waits_ needs the backend first):

- **AC-1** _(built)_: An admin with `SYSTEM_CONFIGURATION.read` on the tenant
  portal (the built in Tenant Admin, spec 0009) opens `/settings` from
  Organization profile in the organisation menu. It shows the Figma's four
  cards: Organization & Details, Operational Metrics, Organization photo and
  Primary contact details. Others do not see the menu entry and cannot open the
  page.
- **AC-2** _(built)_: The header names the page "Organization Profile" on
  `/settings` only.
- **AC-3** _(waits)_: With the counts, each metric shows the count, the limit
  and what is left, never below 0. Visits today shows its change since
  yesterday.
- **AC-4** _(waits)_: Choosing a valid photo saves it at once and confirms with
  a toast. A file that is not a PNG or JPG, cannot be read, is over 800 by 400
  pixels or is over 2 MB is refused with a message, nothing is sent, and the old
  photo stays.
- **AC-5** _(waits)_: Deleting the photo asks first, then shows the initials.
- **AC-6** _(waits)_: Upload, Update and Delete all need
  `SYSTEM_CONFIGURATION.write`. With a photo, Update and Delete show. With none,
  only Upload shows.
- **AC-7** _(built)_: The platform portal keeps its placeholder at `/settings`.
- **AC-8** _(built)_: A detail the API does not send shows a dash, never a 0 or
  a made up value. No control shows that could not save.
- **AC-9** _(built)_: A null or missing limit says there is no limit. A limit of
  0 reads 0.
- **AC-10** _(built)_: Loading, failed (with Retry) and access refused (without
  Retry) each have their own state.
- **AC-11** _(to build)_: While the API leaves out details it will always send
  later, one notice at the top says so. It goes away by itself once they all
  arrive. An empty phone number, type or subdomain does not bring it back. Any
  of those details shows as soon as the API sends it, with no new release.
- **AC-12** _(to build)_: One line under Organization & Details says who can
  change the details. The page has no edit control.
- **AC-13** _(to build)_: If access is refused on a refresh, the refusal
  replaces the details at once. Any other failed refresh keeps them, with a
  warning that says when they were last updated.
- **AC-14** _(waits)_: The organisation's type, subdomain, tenant ID, status and
  primary contact show from the API. Only the built in Tenant Admin receives the
  contact and the counts.
- **AC-15** _(waits)_: A new or deleted photo also shows in the sidebar's
  organisation card, without signing in again. A photo changed by another admin
  shows there once this page reads the record. If no answer comes back, the page
  never claims the change worked or failed.
- **AC-16** _(to build)_: Before release, a tenant admin has opened the page on
  the live API, and the name, plan and limits match the platform's record.

Out of scope: editing the details as a tenant, the renewal date and the visit
hours cap (sent, but not drawn), and hiding menu items by plan feature.

## Decision

**Chosen option**: Option 2: release the page now, explain the gaps, and fill
them from the same endpoint.

- The page keeps the Figma's layout (`HlaydYbHqVVzmZTPkusjmm`, node
  `4642:159339`). Colours and type sizes follow `docs/design.md`.
- It stays read only, except the photo later. CareConnect's Super Admins correct
  the details in Tenant Management (spec 0029).
- The missing fields join `GET /tenant/organization`, so the page still makes
  one request.
- "Fullame" in the Figma is taken as a slip for Full name.

**Exact wording** (new text):

| Where                             | Text                                                                           |
| --------------------------------- | ------------------------------------------------------------------------------ |
| Notice, title                     | "Some details are not available here yet"                                      |
| Notice, text                      | "A dash marks each one. They will show here once they are ready."              |
| Under Organization & Details      | "To change these details or the primary contact, contact CareConnect support." |
| A photo save or delete, no answer | "We could not confirm if the photo was changed"                                |
| Photo saved, toast                | "Organization photo updated"                                                   |
| Photo deleted, toast              | "Organization photo deleted"                                                   |
| Delete dialog, title              | "Delete organization photo?"                                                   |
| Delete dialog, text               | "Your organization's initials will show instead."                              |
| Delete dialog, button             | "Delete photo"                                                                 |
| A refused file                    | The admin photo's own messages, from the shared check                          |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing new. The server owns the record. Today's
type is `Organization` in `features/settings/types.ts`, from the wire schema
`Allowed`. The backend is asked to add these fields to it. They use the names
and types of `TenantRow` and `Usage`, which the platform side already has:

| Field                                                              | Type                      | Sent to               | Can be null |
| ------------------------------------------------------------------ | ------------------------- | --------------------- | ----------- |
| `reference`                                                        | text, such as Tenant-0004 | every tenant role     | no          |
| `status`                                                           | `TenantRow` status        | every tenant role     | no          |
| `organizationType`, `subdomain`                                    | text                      | every tenant role     | yes         |
| `contactName`, `contactEmail`, `contactPhone`                      | text                      | built in Tenant Admin | yes         |
| `activePatients`, `activeCarers`, `visitsToday`, `visitsYesterday` | whole number              | built in Tenant Admin | no          |
| `photoUrl` (slice 3)                                               | web address               | every tenant role     | yes         |

In slice 1, every slice 2 field joins `Organization` as an optional field marked
`// ASSUMED:`, and the page shows those fields instead of a fixed dash. So the
dashes and the notice always follow the same answer.

**API surface** (all under `/api/v1/admin`, bearer token, tenant portal). Only
the first row exists today. The names and errors of the others are our request,
so mark them `// ASSUMED:` until the backend confirms:

| Endpoint                     | Method | Input             | Output                      | Who                   | Key errors                                                          |
| ---------------------------- | ------ | ----------------- | --------------------------- | --------------------- | ------------------------------------------------------------------- |
| `/tenant/organization`       | GET    | none              | `Organization`              | every tenant role     | 401, 403                                                            |
| `/tenant/organization/photo` | POST   | form field `file` | `Organization`              | built in Tenant Admin | 400 `INVALID_IMAGE`, `IMAGE_TOO_LARGE` · 413 `FILE_TOO_LARGE` · 403 |
| `/tenant/organization/photo` | DELETE | none              | `Organization`              | built in Tenant Admin | 403                                                                 |
| `/auth/me`                   | GET    | none              | adds `organisationPhotoUrl` | every admin           | 401                                                                 |

**What we ask of both photo addresses** (`photoUrl` and `organisationPhotoUrl`):
they work in a plain image tag with no token, as `avatarUrl` does, and the
address changes with every upload, so a browser never shows the old photo.

**Value sourcing**:

| Action                   | Value                            | Source                                                                                                                                                                                       |
| ------------------------ | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the page            | Which version to show            | `user.portal` from `/auth/me`                                                                                                                                                                |
| Open the page            | Name, plan, both limits          | `name`, `planName`, `maxPatients`, `maxCarers`                                                                                                                                               |
| Open the page            | Whether to show the notice       | Shown when any of `reference`, `status`, `activePatients`, `activeCarers`, `visitsToday` or `visitsYesterday` is null or missing                                                             |
| Open the page            | Tenant ID and status             | `reference`, and `status` through `TenantStatusBadge`                                                                                                                                        |
| Open the page            | Type and subdomain               | `organizationType` through `organizationTypeLabel`, and `subdomain` through `hostOf`                                                                                                         |
| Open the page            | Slots and seats left             | The limit minus the count, never below 0                                                                                                                                                     |
| Open the page            | Change since yesterday           | `visitChange(visitsToday, visitsYesterday)`                                                                                                                                                  |
| Open the page            | Which day "today" is             | The server, in Nigerian time, as the Tenant Dashboard does                                                                                                                                   |
| A failed refresh         | Last updated time                | The query's `dataUpdatedAt`, through `RefreshNotice`                                                                                                                                         |
| Show the photo           | Photo or initials                | `photoUrl`, or the initials of `name`                                                                                                                                                        |
| Check a photo            | Types, pixels, size and messages | `readPhoto`, `PHOTO_TYPES` and `PHOTO_MAX`, moved out of `useProfilePhotoController` to a shared file                                                                                        |
| Save or delete a photo   | The new photo on the page        | `photoUrl` in the answer, stored in the query cache                                                                                                                                          |
| Show the sidebar's photo | Photo or initials                | `AdminUser.organisationPhotoUrl`: from `/auth/me` at sign in, then through a new `setOrganisationPhotoUrl` action, keyed by user id, each time the page reads, saves, deletes or reads again |
| No answer to a photo     | What the photo is now            | Read `/tenant/organization` again                                                                                                                                                            |

The notice reads only fields that are never null once they exist. That is how it
tells "not sent yet" from "this organisation has no phone number".

**Key invariants**:

- No value is invented. Unknown is a dash, and only a real 0 reads 0.
- The app never works the counts out from other endpoints, as those need other
  permissions and may count differently.
- Nothing on this page changes a record other than the photo.

**Security model**:

- The page needs `SYSTEM_CONFIGURATION.read` and the photo actions need
  `SYSTEM_CONFIGURATION.write`. On the tenant portal both come from the built in
  Tenant Admin role (spec 0009).
- The contact is a named person's email and phone, which is personal data under
  Nigeria's data protection law (NDPR). Hiding the page is not enough, because
  every tenant role can call the endpoint. The backend must leave the contact
  and the counts out for other roles.
- The server takes the organisation from the token, never from the request.
- The backend should record photo changes in the audit log.

**Critical test scenarios**:

- Today's answer: the notice, the dashes and the contact line show, verifies
  **AC-8**, **AC-11**, **AC-12**
- A full answer with no phone number: no notice, and a dash for the phone,
  verifies **AC-11**, **AC-14**
- A count of 0 reads 0 and brings no notice, verifies **AC-8**, **AC-11**
- A refresh that answers 403 removes the details. One that answers 500 keeps
  them with the warning, verifies **AC-13**
- The new fields arrive early: the values show and the notice goes, verifies
  **AC-11**
- A custom tenant role is refused the page, verifies **AC-1**
- A photo upload with no answer claims nothing, and the page shows what the
  server has, verifies **AC-15**

## Build plan

Slice 1, now. It needs nothing from the backend:

1. [x] Connect the page to `GET /tenant/organization`, with the mock group and
       the Figma's layout, satisfies **AC-1**, **AC-2**, **AC-7** to **AC-10**
2. [x] Add the coming fields as optional, show them in place of the fixed
       dashes, and add the notice and its rule, satisfies **AC-8**, **AC-11**
3. [x] Add the line that says who can change the details, satisfies **AC-12**
4. [x] Show the refusal when a refresh is refused, and `RefreshNotice` for other
       failures, satisfies **AC-13**
5. [ ] Live API pass with a real tenant login, satisfies **AC-16**

Slice 2, when the details and counts are in the contract:

6. [ ] Run `yarn api:pull` and `yarn api:types`, take the slice 2 fields from
       the contract in place of the assumed ones, and fill the mock, satisfies
       **AC-14**
7. [ ] Check the metrics with real counts, satisfies **AC-3**
8. [ ] On the live API, check that the built in Tenant Admin receives every
       slice 2 field, and a custom role receives no contact and no counts,
       satisfies **AC-14**

Slice 3, when the photo is in the contract:

9. [ ] Add upload and delete with the same checks as the admin photo, satisfies
       **AC-4**, **AC-5**, **AC-6**
10. [ ] Show the photo in the sidebar's organisation card, and handle a lost
        answer, satisfies **AC-15**

## Consequences

**Positive**:

- You can release now, and every value on the page is true.
- Each later slice fills in a gap without changing the layout.

**Negative / tradeoffs**:

- Until slice 2, 10 of the 12 values show a dash. The page says why, but it will
  look thin.
- One endpoint means slow counting would slow the whole page.
- The backend has to send different fields to different roles from one endpoint.

**Neutral**:

- The supporting line stays as the Figma draws it. It mentions compliance
  settings, though the page shows none.
- `OperationalMetrics` is shared with a tenant's Overview (spec 0029), so a
  change there shows in both places.

## Follow-up

- [ ] Ask the backend for the slice 2 fields, with the contact and counts for
      the built in Tenant Admin only.
- [ ] Ask the backend for the slice 3 photo endpoints, and for
      `organisationPhotoUrl` on `/auth/me`, with the two rules for photo
      addresses.
- [ ] Hiding tenant menu items by plan feature is a separate decision. The
      endpoint sends `features`, but the contract does not say which menu item
      each one belongs to.
