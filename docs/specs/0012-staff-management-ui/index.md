# 0012. Staff Management, staff and staff types on the live API

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Staff Management lets a tenant admin add carers and supervisors, follow their
records, suspend or deactivate them, and define staff types. The screens exist
but show made up data. This spec keeps their structure, connects them to the
real API, and removes what the API cannot support, such as editing someone's
bank account. Approving a carer's identity check (KYC) stays in features 7 and
8, so until those are built a new carer cannot be approved in the portal.

## Requirements

**User stories**:

- As a tenant admin, I want to add a carer or supervisor and see where their
  invitation stands, so that they can start work.
- As a tenant admin, I want to suspend or deactivate someone with a reason and a
  date, so that they lose access at the right time and the reason is on record.
- As a tenant admin, I want to see competencies, certificates and payouts, so
  that I can answer questions about a staff member.
- As an admin who configures the module, I want to define staff types, so that
  each person gets an allowed pay band and clear requirements.

**Acceptance criteria** (the screens are built on stub data; none of these is
met on the live API yet):

_All pages_

- **AC-1**: A tenant admin with `CARE_STAFF.read` sees Staff and Staff types.
  Without it, or on the platform portal, nobody does.
- **AC-2**: Figures and lists come from the API, which filters and pages them.
  Tab, filters and page live in the URL. Search text does not.
- **AC-3**: Loading, empty, no match, failed and unknown record each have their
  own state. A failed refresh keeps what is on screen and says so. If the API
  refuses access, the data goes at once.
- **AC-4**: Controls the admin may not use are hidden. Creating, editing and
  archiving a staff type need `CARE_STAFF.configure`. Every other save needs
  `CARE_STAFF.write`.
- **AC-5**: Just before a status or invitation action is sent, the record is
  read again. If its status or scheduled change is no longer what the admin was
  looking at, nothing is sent and the newest record shows. If that read fails,
  nothing is sent.
- **AC-6**: Editing a staff member, a staff type or a payout frequency asks
  first when someone else changed the same values meanwhile. A save whose answer
  is lost is never sent again by itself.

_Staff list_

- **AC-7**: The list shows Total staff, Active and Pending Verification, the
  tabs All, Carer and Supervisor, and a search box. Filters are one status, one
  staff type, one pay band and a date added range. All of them combine.

_Adding and editing_

- **AC-8**: Add Staff offers Carer and Supervisor only. Name, email, role, staff
  type, pay band and start date are required. A carer may also have a
  supervisor; with none chosen, the form says that one can be assigned later and
  the profile shows "Not assigned".
- **AC-9**: Pay Band offers only the bands linked to the chosen staff type. A
  single band is filled in. Changing the type clears a band that no longer fits.
  A type with no usable band says so, and that someone who manages staff types
  must link one.
- **AC-10**: An email already in use shows beside the email field. When the
  person was added, or an invitation resent, but no email went out, a warning
  says so and points to Resend invitation, with a link to the profile after
  adding. Adding someone leaves the admin on the list.
- **AC-11**: Everyone except Deactivated people can be edited. Email and role
  show but cannot be changed.

_Profile and status_

- **AC-12**: The profile shows personal, employment and identity details and the
  activity log. NIN and BVN show only as the API masks them.
- **AC-13**: An invited person's profile shows when the invitation expires or
  that it has expired, with Resend Invitation and Cancel Invitation. A second
  click while one is being sent does nothing.
- **AC-14**: Suspend and Deactivate need a reason from a list and a date of
  today or later. Choosing Other makes the details required. "Email the staff
  member" starts ticked. A suspended person can be reinstated after a
  confirmation.
- **AC-15**: Deactivate has a second step that names the person and says it is
  permanent. Nothing is sent before it is confirmed.
- **AC-16**: A change dated in the future leaves the status as it is and shows a
  banner with its date and reason. An Active or Pending person's change can be
  cancelled from the banner, after a confirmation saying that it restores access
  if the change has already happened.
- **AC-17**: When someone is on a visit, the API refuses the change. The form
  stays open with everything typed, says why, and links to that person's visits
  for an admin who may see them.
- **AC-18**: A profile with visits to reassign shows a warning with the count,
  and a link to that person's upcoming visits for an admin who may see them.

_Tabs_

- **AC-19**: Competencies shows each one's status, dates and details, and marks
  those the staff type requires. It is view only.
- **AC-20**: Certificates shows each one's review status, expiry, details and
  file name and size, with a line saying the file cannot be opened here yet. It
  is view only.
- **AC-21**: Wallets & Payouts shows for carers only, with balances (including
  On hold) and payout history with any failure reason. The bank account is read
  only, and with none it says that the carer adds it in the app.
- **AC-22**: With a bank account, the payout frequency can be changed to Daily,
  Weekly or Monthly. Without one, the control is hidden and the card says why.
  An account that is not verified yet can still have its frequency changed.

_Staff types_

- **AC-23**: The list shows three figures, the tabs All, Active and Archived, a
  search box and cards. A type's page shows its linked bands with rates, its
  required competencies, the staff who hold it and its activity log.
- **AC-24**: A staff type needs a name and at least one pay band. Bands already
  linked stay linked unless the admin removes them, even archived ones. Required
  competencies are typed in, with suggestions from your other staff types. A
  name already in use shows beside the name field.
- **AC-25**: Archiving asks first, says that it cannot be undone here, and gives
  the number of staff who keep the type. An archived type is read only and is
  not offered for new staff.

## Decision

**Chosen option**: Option 2: Keep the structure and follow the API.

Keep the staff list, the four tab profile and the staff types pages. Connect
each to its endpoint, and remove every control and value the API cannot support.

**Implementation skills**: `tanstack-query` and `msw` (both installed for the
engineer, not in the repo)

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns the data, so there is no migration. Types
come from `lib/api/openapi.json` through `features/staff/types.ts`.

| Entity         | Key               | How many                      | Wire types                                              |
| -------------- | ----------------- | ----------------------------- | ------------------------------------------------------- |
| Staff member   | `id`              | many per tenant               | `StaffRow`, `StaffDetail`, `StaffInput`, `StaffCreated` |
| Status change  | part of the staff | one at most                   | `StatusChange`, `StaffStatusInput`                      |
| Staff type     | `id`, unique name | many; each person holds one   | `StaffType`, `StaffTypeInput`                           |
| Pay band       | `id`              | many per type, one per person | `BandRef` (Finance owns the record)                     |
| Supervisor     | a staff member    | none or one per carer         | `supervisorId`, `supervisorName`                        |
| Competency     | `id`              | many per person               | `Competency`                                            |
| Certificate    | `id`              | many per person               | `Certificate`                                           |
| Wallet         | under the carer   | one per carer, many payouts   | `Wallet`, `Bank`, `Payout`, `FrequencyInput`            |
| Activity entry | `id`              | many per person or staff type | `Activity`                                              |

**State transitions** (the API decides them):

- Staff: Invited → Pending Verification → Active. Accepting the invitation and
  passing KYC happen outside this feature.
- Active or Pending Verification → Suspended or Deactivated, today or on a later
  date.
- Suspended → its state after reactivation (show what the API returns), or →
  Deactivated. Deactivated is final.
- Invited → invitation cancelled. The person leaves the page.
- Staff type: Active → Archived. Final in this portal.

**Actions by status** (all inside `<Can permission="CARE_STAFF.write">`):

| Status          | No scheduled change             | With a scheduled change                          |
| --------------- | ------------------------------- | ------------------------------------------------ |
| Invited         | Edit, Resend, Cancel invitation | Does not apply                                   |
| Pending, Active | Edit, Suspend, Deactivate       | Edit, and Cancel on the banner                   |
| Suspended       | Edit, Reinstate, Deactivate     | Edit, Reinstate. The banner has no Cancel button |
| Deactivated     | None                            | Does not apply                                   |

One endpoint both lifts a suspension and cancels a scheduled change. For a
suspended person the two cannot be told apart, so only Reinstate shows, and its
dialog says that it also cancels the scheduled deactivation.

**API surface**: all under `/api/v1/admin/tenant/staff`, with a bearer token.
The contract does not state permissions, so each is `ASSUMED:` until the live
pass.

| Endpoint                  | Method | Key inputs                                                                            | Returns            | Permission | Key errors                                                                                                   |
| ------------------------- | ------ | ------------------------------------------------------------------------------------- | ------------------ | ---------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                       | GET    | `role`, `status`, `search`, `staffTypeId`, `payBandId`, `from`, `to`, `page`, `size`  | page of `StaffRow` | read       |                                                                                                              |
| `/summary`                | GET    |                                                                                       | `StaffSummary`     | read       |                                                                                                              |
| `/`                       | POST   | `fullName`, `email`, `role`, `staffTypeId`, `payBandId`, `startDate`, `supervisorId?` | `StaffCreated`     | write      | `EMAIL_IN_USE`, `STAFF_TYPE_NOT_FOUND`, `PAY_BAND_NOT_FOUND`, `PAY_BAND_NOT_ALLOWED`, `SUPERVISOR_NOT_FOUND` |
| `/{id}`                   | GET    |                                                                                       | `StaffDetail`      | read       | 404                                                                                                          |
| `/{id}`                   | PUT    | the same body; email and role sent back unchanged                                     | `StaffDetail`      | write      | `EMAIL_LOCKED`, `ROLE_LOCKED`, and the POST errors                                                           |
| `/{id}/suspend`           | POST   | `reason`, `details?`, `effectiveOn`, `notifyStaff`                                    | `StaffDetail`      | write      | 409 `ACTIVE_VISIT`                                                                                           |
| `/{id}/deactivate`        | POST   | the same body                                                                         | `StaffDetail`      | write      | 409 `ACTIVE_VISIT` (`ASSUMED:`)                                                                              |
| `/{id}/reactivate`        | POST   | none                                                                                  | `StaffDetail`      | write      |                                                                                                              |
| `/{id}/invitation/resend` | POST   | none                                                                                  | `StaffCreated`     | write      |                                                                                                              |
| `/{id}/invitation`        | DELETE | none                                                                                  | 204                | write      |                                                                                                              |
| `/{id}/activity`          | GET    |                                                                                       | `Activity[]`       | read       |                                                                                                              |
| `/{id}/competencies`      | GET    |                                                                                       | `Competency[]`     | read       |                                                                                                              |
| `/{id}/certificates`      | GET    |                                                                                       | `Certificate[]`    | read       |                                                                                                              |
| `/{id}/wallet`            | GET    |                                                                                       | `Wallet`           | read       |                                                                                                              |
| `/{id}/payout-schedule`   | PUT    | `frequency`                                                                           | `Wallet`           | write      | 409 `NO_BANK_ACCOUNT`                                                                                        |
| `/types`                  | GET    | `status`, `search`, `page`, `size`                                                    | page of types      | read       |                                                                                                              |
| `/types/summary`          | GET    |                                                                                       | `StaffTypeSummary` | read       |                                                                                                              |
| `/types`                  | POST   | `name`, `payBandIds`, `description?`, `competencies?`                                 | `StaffType`        | configure  | 409 `NAME_IN_USE`                                                                                            |
| `/types/{id}`             | GET    |                                                                                       | `StaffType`        | read       | 404                                                                                                          |
| `/types/{id}`             | PUT    | the same body                                                                         | `StaffType`        | configure  | 409 `NAME_IN_USE`                                                                                            |
| `/types/{id}/archive`     | POST   | none                                                                                  | `StaffType`        | configure  |                                                                                                              |
| `/types/{id}/activity`    | GET    |                                                                                       | `Activity[]`       | read       |                                                                                                              |

`page` counts from 0. The staff list asks for 10 a page, staff types for 9.
Dropdowns use the existing `pickersQueries.options` with `staff-types`,
`pay-bands` and `supervisors` (active ones only, at most 200).

**Value sourcing** (values that are not plain fields, or whose stub field has no
match in the API):

| Where           | Value                                     | Source                                                                                                                                                                                         |
| --------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every list      | Figures                                   | The `summary` call. Never counted from the rows, and not changed by filters                                                                                                                    |
| Every page      | "Today"                                   | The calendar day in Lagos, from `toIsoDate`                                                                                                                                                    |
| Every page      | A missing value                           | "Not recorded". A missing name falls back to the email                                                                                                                                         |
| Every page      | Unknown status or type word               | Plain grey words from `humanizeEnum`                                                                                                                                                           |
| Every page      | Money                                     | `formatMoney` with the wallet's `currency`, or naira when it is missing. Hourly rates are naira                                                                                                |
| Activity log    | Title, who, when                          | `Activity.event`, `actorName` ("System" when missing), `at`, with `note` below. Newest first                                                                                                   |
| Staff list      | Picture                                   | `avatarUrl`, else initials                                                                                                                                                                     |
| Staff list      | Staff type and pay band filter options    | The `staff-types` and `pay-bands` pickers                                                                                                                                                      |
| Profile         | Subtitle                                  | `staffTypeName` (else the role) and `email`, leaving out whatever is missing. The stub's staff code has no source, so it goes                                                                  |
| Profile         | Carer only parts                          | The supervisor row, the Wallets & Payouts tab and its call need `role` to be exactly `CARER`. A missing role hides them                                                                        |
| Every action    | Who changed it first                      | `decidedBy` with the newest line of `/{id}/activity` or `/types/{id}/activity`, read only when the check finds a change. If that fails, "someone else"                                         |
| Profile         | Assigned supervisor                       | `supervisorName`, carers only, else "Not assigned". No picture                                                                                                                                 |
| Profile         | Invitation expiry                         | `inviteExpiresAt` against now, or "Expiry not recorded" when it is missing                                                                                                                     |
| Profile         | Scheduled banner                          | `statusChange` with `scheduled` true: its `status`, `effectiveOn` and `reason`                                                                                                                 |
| Profile         | Why someone is suspended or deactivated   | `statusChange` with `scheduled` false: `reason`, `details` and `effectiveOn`. When it holds a scheduled deactivation instead, the page points to the activity log                              |
| Profile         | Visits to reassign                        | `visitsToReassign` when above 0, for any role. Links to `/visits` with the Upcoming tab and the person's id as `carerId`                                                                       |
| Profile         | Message after a status action             | Written from the status and `visitsToReassign` the API returns. It never says that visits were flagged, or that a person still pending can take visits                                         |
| Add Staff       | Link in the "not emailed" warning         | `StaffCreated.staff.staff.id`. When it is missing, the warning says to find the person in the list                                                                                             |
| Profile         | Pending note                              | Status is `PENDING_VERIFICATION`: "Waiting for an identity check." No KYC detail or link until feature 8                                                                                       |
| Staff form      | Pay band choices                          | `payBands` from `GET /types/{id}` for the chosen type, kept only when they are in the `pay-bands` picker (so archived bands drop out), plus the saved band while the type is unchanged         |
| Staff form      | Saved type or supervisor no longer active | Kept as a choice, by its saved name                                                                                                                                                            |
| Status form     | Reasons                                   | The two lists in `features/staff/rules.ts` (`ASSUMED:` wording). The visible words are what is sent                                                                                            |
| Competency      | Required mark                             | `Competency.required`. Missing required ones are not listed, because the API does not say which are missing                                                                                    |
| Competency      | "What it covers", training, audit         | No source, so they go. `details`, `achievedAt` and `expiresAt` stay                                                                                                                            |
| Certificate     | Badges                                    | `reviewStatus` ("Not reviewed" when missing), plus Expired when `expired` is true                                                                                                              |
| Certificate     | File                                      | `fileName` and `sizeBytes`. The audit card has no source, so it goes                                                                                                                           |
| Certificate     | Details                                   | `title`, `type`, `issuingBody`, `certificateNumber`, `issuedOn` and `expiresOn` ("No expiry" when missing)                                                                                     |
| Wallet          | Balances                                  | `totalEarned`, `available`, `pending`, `onHold`, `paidOut`. The first is labelled "Total earned", not "Total wallet balance". A missing one shows "Not recorded", never zero                   |
| Wallet          | Payout row                                | `reference`, `periodStart` to `periodEnd`, `amount`, `status`, `failureReason`. Sorted by `initiatedAt`, newest first, with missing dates last                                                 |
| Wallet          | Account number                            | `Bank.accountMasked` exactly as sent                                                                                                                                                           |
| Wallet          | Account verification status               | `Bank.status`: `VERIFIED` is green (`ASSUMED:`), any other word is amber, through `humanizeEnum`                                                                                               |
| Wallet          | Frequency and next date                   | `Bank.payoutFrequency` ("Not set" when missing) and `nextPayoutOn`. The day and start date go                                                                                                  |
| Staff type      | Rates                                     | `StaffType.payBands[].hourlyRate`                                                                                                                                                              |
| Staff type      | Carers assigned                           | `carersAssigned`, as a number. The photo stack goes                                                                                                                                            |
| Staff type      | Three figures                             | `StaffTypeSummary`: `total`, `active` and `carersAssigned`                                                                                                                                     |
| Staff type page | Staff who hold it                         | `GET /staff?staffTypeId=`, every status, 10 a page, with the page in the URL. Columns: name, role, pay band and status. Includes supervisors, so it has its own total beside "Carers assigned" |
| Archive dialog  | Staff who keep the type                   | `totalItems` of that same call, read when the dialog opens. If it fails, the dialog gives no number                                                                                            |
| Staff type form | Pay band choices                          | The `pay-bands` picker by name, plus every band already linked, by its saved name. A rate shows only for linked bands, from `BandRef.hourlyRate`, because the picker has none                  |
| Staff type page | Rate history, pay example                 | No source, so they go                                                                                                                                                                          |
| Staff type form | Competency suggestions                    | Distinct `competencies` from `GET /types?status=ALL&size=100`, ignoring case. If that fails, typing still works                                                                                |

**Key invariants**:

- The portal never sends a status or invitation action on a record it has not
  just read again. Use `decide`, and `checkClash` for edits.
- The compared values are fixed when a dialog opens. See "Checks before a save".
- After any status action, the page shows the status the API returns. It never
  works out the next one.
- Cancelling a scheduled change never shows for a suspended person.
- The bank account is never editable, and no full account number, NIN or BVN is
  asked for, stored or shown.
- `devInviteLink` is never shown, logged or cached. The add and resend calls
  return only the id, `emailSent` and `inviteExpiresAt`, so the link never
  reaches the mutation cache either.
- The payout frequency is sent with `money: true`, so any 5xx counts as a lost
  answer.
- A staff record missing its email or role cannot be saved, because the API
  needs both. Edit then explains this with `DisabledReason`.
- Form limits the API does not give are `ASSUMED:`: name 120, details 500, staff
  type name 60 and description 200. A longer saved value may stay unchanged.
  Competency names use `LIMITS.competency.title`.
- Saving staff or staff types also refreshes the `staff-types`, `supervisors`
  and `carers` pickers, and the Finance pay band pages that count them.

**Checks before a save** (the values compared with the fresh read):

| Save                                          | Compared values                                                               | Offer only Reload when            |
| --------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------- |
| Suspend, Deactivate, Reinstate, Cancel change | `status`, and `statusChange` with its `status`, `effectiveOn` and `scheduled` | Never asks: any change stops it   |
| Resend, Cancel invitation                     | `status` and `inviteExpiresAt`                                                | Never asks: any change stops it   |
| Edit staff                                    | `fullName`, `staffTypeId`, `payBandId`, `supervisorId`, `startDate`           | The person is now Deactivated     |
| Edit staff type                               | `name`, `description`, `payBands` ids, `competencies`                         | The type is now Archived          |
| Archive staff type                            | `status`                                                                      | Never asks: any change stops it   |
| Payout frequency                              | `bank.payoutFrequency`                                                        | There is no bank account any more |

**Refusals the form must show**: `lib/saving.ts` turns a refusal other than 400
or 422 into a toast and loses its code. So each `send` catches the codes below
itself, as `DischargeFlow.tsx` does for patients, and the form stays open. A
caught refusal is never reported as saved.

| Code                                         | Where it shows                                         |
| -------------------------------------------- | ------------------------------------------------------ |
| `EMAIL_IN_USE`, `EMAIL_LOCKED`               | Email                                                  |
| `ROLE_LOCKED`                                | Role                                                   |
| `STAFF_TYPE_NOT_FOUND`                       | Staff type                                             |
| `PAY_BAND_NOT_FOUND`, `PAY_BAND_NOT_ALLOWED` | Pay band                                               |
| `SUPERVISOR_NOT_FOUND`                       | Supervisor                                             |
| `NAME_IN_USE`                                | Staff type name                                        |
| `ACTIVE_VISIT`                               | A message at the top of the status form, with the link |
| `NO_BANK_ACCOUNT`                            | A message, and the wallet is read again                |

**Security model**:

- The portal hides what the admin may not use. The API decides, and keeps each
  tenant's records apart.
- These are personal and pay records, covered by the Nigeria Data Protection
  Act. Search text stays out of the URL, and identity numbers stay masked.
- The API writes the activity log. The portal shows it and never edits it.

**Critical test scenarios**:

- Add a carer with the type's only band and no supervisor. They show as Invited,
  and the profile says "Not assigned", verifies **AC-8**, **AC-9**
- Rename a staff type that has an archived band. The band stays linked, verifies
  **AC-24**
- The API answers `emailSent: false`. The warning points to Resend invitation,
  after adding and after resending, verifies **AC-10**
- Two admins act on the same person. The second sees the newest record and
  nothing is sent, verifies **AC-5**
- Suspend during a visit. The form stays open with its values, verifies
  **AC-17**
- Schedule a deactivation for next week, then cancel it. The status never
  changes, verifies **AC-16**
- A suspended person with a scheduled deactivation shows no Cancel button,
  verifies **AC-16**
- Choose Other with no details. Nothing is sent, verifies **AC-14**
- Close the second Deactivate step. Nothing is sent, verifies **AC-15**
- Open `?tab=wallet` for a supervisor. The Overview shows and no wallet call is
  made, verifies **AC-21**
- A reader sees no write control, and a writer sees no staff type control,
  verifies **AC-4**
- Near midnight in Lagos, with the browser in another time zone, the earliest
  date allowed is the Lagos day, verifies **AC-14**

## Build plan

The staff list and profile come first as the thin thread through API call, mock,
screen and test. Each later step adds one strand the same way, and deletes its
stub.

1. Add the `staff` group to `lib/api/groups.ts`, its mock handlers on
   `tenantGroup`, and `features/staff/types.ts` with key tests. Share the mock
   staff types and bands with the finance fixtures. Connect the list, figures,
   search and filters, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-7**
2. Profile header, Overview and activity log by id, satisfies **AC-3**,
   **AC-12**
3. Add Staff and Edit, with the linked pay bands and the clash check, satisfies
   **AC-4**, **AC-6**, **AC-8** to **AC-11**
4. Resend and cancel an invitation, with the expiry line, satisfies **AC-5**,
   **AC-10**, **AC-13**
5. Suspend, deactivate and reinstate, with the scheduled banner and the visits
   warning. Add a `carerId` filter in the URL of the visits list, shown as a
   removable filter, satisfies **AC-5**, **AC-14** to **AC-18**
6. Competencies and Certificates tabs, satisfies **AC-19**, **AC-20**
7. Wallets & Payouts tab. Delete the bank details dialog and its controller,
   satisfies **AC-6**, **AC-21**, **AC-22**
8. Staff types list, page, form and archive, satisfies **AC-4**, **AC-6**,
   **AC-23** to **AC-25**
9. Delete what is left of `features/staff/stubs/` and the unused files in
   `public/stub/staff/`, and rewrite `verify.md` for these criteria, satisfies
   **AC-1** to **AC-25**
10. Try every page and save on the live API with a tenant login, and correct any
    word or permission the server refuses. Release waits for this, satisfies
    **AC-1** to **AC-25**

## Code area

- `features/staff/**`, `app/(admin)/staff/**`
- `mocks/handlers/staff.ts`, `mocks/fixtures/staff.ts`, `mocks/store.ts`,
  `mocks/handlers/pickers.ts`, `mocks/fixtures/finance.ts`
- `lib/api/groups.ts`, `mocks/handlers/index.ts`
- `features/visits/components/list/VisitsScreen.tsx` and the visits mock (the
  `carerId` filter)

## Consequences

**Positive**:

- Every value on screen has a source, and every control does something real.
- An admin cannot redirect a carer's pay by editing a bank account.
- A refused pay band is mostly prevented before the form is sent.

**Negative / tradeoffs**:

- A new carer stays in Pending Verification until KYC (features 7 and 8) is
  built, so those should come next.
- Nobody can review a certificate or correct a competency in the portal, though
  the API allows both.
- Admin roles cannot be invited from here, and no other tenant page does it yet.
- Filters take one value each, where the Figma lets you tick several.
- Archiving a staff type by mistake can only be undone by the backend team.
- Several screens now differ from the Figma: bank details, payout settings,
  transactions, the staff type page and the scheduled banner.
- The check before a save is best effort. Two saves in the same second can still
  collide.

**Neutral**:

- `/kyc`, `/users` and `/supervisors` stay as placeholders and are not part of
  this.

## Follow-up

Questions and requests for the backend team:

- [ ] Confirm the permission each staff endpoint checks.
- [ ] Confirm what `/reactivate` does for a suspended person who also has a
      scheduled deactivation.
- [ ] Confirm that `PAY_BAND_NOT_ALLOWED` means the staff type is not linked to
      the band, and what happens to people on a band that is later unlinked.
- [ ] Confirm that `ACTIVE_VISIT` also applies to deactivating, and whether it
      applies to a future date.
- [ ] Confirm whether cancelling an invitation removes the person.
- [ ] Confirm that someone on an archived staff type, an unlinked pay band or an
      inactive supervisor can still be edited.
- [ ] Confirm the bank and payout status words, and the field length limits.
- [ ] Add a way to open a certificate file.
- [ ] Add restore for staff types, and filters that take several values.
- [ ] Say which required competencies a person is missing.

Others:

- [ ] Ask your operations team to check the suspension and deactivation reasons.
- [ ] Ask the designer to review the screens that now differ from the Figma.
- [ ] Certificate review (approve or reject), once a file can be opened.
- [ ] Inviting organisation admins with a tenant role, as its own feature.
