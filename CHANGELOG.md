# Changelog

All notable changes to this project are documented in this file. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Role management on both portals (see spec 0007). Admins who may configure
  access can list, create, edit, activate, deactivate and delete roles at
  `/roles`, `/roles/new`, `/roles/{id}` and `/roles/edit/{id}`.
- The role list has stat cards (Total Roles, Assigned Users, Active Roles), All,
  Active and Inactive tabs, a search that runs on Enter, nine cards per page
  with admin avatars, and loading, empty, no results and error states.
- Role details show the role information, the permission matrix, a dialog
  listing the admins assigned, a status switch and Delete.
- Create and edit forms build a role from a Read, Write and Configure matrix.
  Write or Configure ticks Read, and unticking Read clears the row. Saving with
  nothing ticked shows "Please select at least one permission before saving.",
  and a save is refused until the permission list has loaded.
- Leaving a form with unsaved changes (Cancel, a link, reload or closing the
  tab) asks first.
- Deactivating a role that admins hold warns first. Deleting a role that is
  still assigned is blocked and shows how many users hold it.
- Built in roles keep Edit, Delete and the status switch visible but blocked,
  with the reason "Built in roles cannot be changed".
- Changing your own role in a way that removes your access to Roles warns first.
  After any change to your own role, your permissions refresh at once, so the
  sidebar and the route guard follow.
- Admins with read only access can open the role pages but see no write
  controls, and are sent home from the create and edit pages.
- Mock handlers for every roles endpoint, plus two sign in fixtures for trying
  it in mock mode: `access@careconnect.test` (holds the editable Access Admin
  role) and `viewer@careconnect.test` (read only).
- `Avatar` and `AvatarStack` components, with an initials fallback.
- Tenant management on the platform portal (see spec 0029), connected to the
  API. Super Admins can find, provision, edit, configure, suspend, reactivate
  and deactivate care organisations at `/tenants`, `/tenants/new`,
  `/tenants/{id}` and `/tenants/edit/{id}`.
- The tenant list has four figures, status tabs, a plan filter and a search by
  name or tenant ID, five to a page. Search text never enters the URL.
- Tenant details show the record, subscription and renewal in three tabs,
  including the full Subscription History.
- Provisioning needs both `TENANT_MANAGEMENT.write` and
  `SUBSCRIPTION_BILLING.read`, because every new tenant needs a plan.
- The Subscription Configuration panel changes a tenant's plan, limits, dates
  and features. Choosing another plan brings in that plan's limits and features.
- A save that takes a feature away, or sets a patient or carer limit below
  current use, lists each loss and asks first.
- Record Payment on every tenant that is not deactivated. If the answer is lost,
  nothing is sent again by itself, and the admin must tick that they checked
  Subscription History before recording again.
- Editing or configuring a tenant that someone else changed meanwhile asks
  whether to reload or save anyway. Saving anyway keeps their other changes. If
  they changed the plan or deactivated the tenant, only Reload is offered.
- Extend Renewal checks the renewal date again first, and sends nothing if it
  moved.
- Deactivating a tenant needs its name typed, and makes its record read only.
- Admins with read only access to tenants see no actions. Without
  `SUBSCRIPTION_BILLING.read`, the plan filter is hidden and a tenant's plan
  cannot be changed.
- Mock handlers for the tenant endpoints and the plan list.
- Permission checks accept `allOf` (every permission listed) beside `anyOf`.
- Tenant finance on the tenant portal (see spec 0010), connected to the API.
  Admins with `FINANCE.read` get seven pages under `/finance`: Earnings
  settlement, Direct debit, Invoices, Payouts, Pay bands, Deductions and
  Financial reports. The portal never moves money. Finance sends it at the bank
  and records the result here.
- Every create, edit, archive and money action needs `FINANCE.write`. Without
  it, admins see no such controls and cannot open the create and edit pages.
- Earnings settlement shows what each visit pays. A pending visit that is not in
  a payout can be flagged for dispute, and a disputed one released or rejected
  with a note the carer will read. A visit with no pay band can be recalculated
  after a preview.
- Run Payouts creates one pending payout per carer up to a chosen day, then
  lists the payouts made and the carers skipped, with the reason. Each payout is
  then recorded as Processed or Failed.
- Direct debit mandates can be registered, activated once the bank approves, and
  cancelled with a reason. Only the last 4 digits of the account number are
  kept.
- Run Collection lists the mandates that are due and their total. If that list
  changed by the time the admin confirms, nothing is sent and the new list
  shows. A failed collection can be retried or converted to an invoice, which is
  sent to the patient right away.
- Invoices can be saved as a draft or sent, to the patient or a registered
  family member. A draft can be edited, deleted or sent from its page.
- Pay bands and deduction sets can be added, edited and archived. A new pay rate
  starts today or later. Deduction sets are kept for the records only, and do
  not change what carers are paid.
- Three financial reports (Revenue Summary, Earnings Payout and Collection
  Performance) cover this week, month or quarter so far, for all patients or
  one.
- CSV export of earnings settlements (up to 10,000 visits) and of each report.
  Payouts and mandates export the page on screen.
- If the answer to a payout run, a collection run, a new invoice or a new
  deduction set is lost, nothing is sent again by itself. Sending another stays
  blocked until the admin ticks that they checked the list, or reloads the tab.
- Finance actions on a saved record read it again first, and send nothing if it
  can no longer take that action. Editing a pay band, deduction set or draft
  invoice that someone else changed asks whether to reload or save anyway.
- Mock handlers for the finance endpoints, as the `finance` API group.
- My Profile at `/profile` (see spec 0033), connected to the API for Super
  Admins. They can change their photo and password, turn emailed sign in codes
  on or off, and see where their account has signed in. Name, email and role are
  read only.
- Tenant admins see their own details and photo only, because the backend has no
  profile endpoints for them yet. A note says who can change their role.
- A profile photo can be a PNG or JPG up to 800 by 400 pixels and 2 MB. It shows
  as a preview until it is saved, then in the header and account menus too.
- A new password needs 12 to 72 characters and must differ from the current one.
  Saving it signs the admin out on their other devices, and the card says so
  first.
- Turning emailed sign in codes on or off needs a code sent to the admin's
  email. Turning them off warns that the password alone will then sign them in.
  If the server makes the codes compulsory, the switch is blocked and says why.
- The logins list shows up to 10 recent logins, open and ended, with the device,
  IP address and sign in time.
- If the answer to a photo, password or code is lost, nothing is sent again by
  itself. A photo or password says it could not be confirmed. A code check reads
  the setting again and follows what the server has.
- Mock handlers for the profile endpoints, as the `profile` API group.
- Staff management on the tenant portal (see spec 0012), connected to the API in
  place of made up data. Admins with `CARE_STAFF.read` get the staff list,
  profiles and staff types at `/staff`, `/staff/{id}`, `/staff/types` and
  `/staff/types/{id}`.
- Adding and editing staff, invitations, status changes and payout frequency
  need `CARE_STAFF.write`. Creating, editing and archiving staff types need
  `CARE_STAFF.configure`. Without them, admins see no such controls.
- The staff list has three figures, All, Carer and Supervisor tabs, filters for
  status, staff type, pay band and date added, and a search by name or email.
  Search text never enters the URL.
- Admins can add carers and supervisors, who get an emailed invitation. The form
  offers only the active pay bands linked to the chosen staff type. If no email
  went out, a warning points to Resend invitation.
- Everyone except deactivated staff can be edited. Email and role cannot change
  after someone is added.
- An invited person's profile shows when the invitation expires, and it can be
  resent or cancelled there.
- Staff can be suspended, reinstated or deactivated, with a reason and a date of
  today or later. Deactivating is permanent and asks twice. A future change
  shows in a banner, where it can be cancelled unless the person is suspended.
- If the API refuses a suspension or deactivation because the person is on a
  visit, the form stays filled in and says why. Once they are suspended or
  deactivated, their profile counts the upcoming visits that need someone else.
- Profiles show competencies and certificates, read only. Carers also have a
  wallet tab with balances, payout history and a payout frequency that can be
  changed once they have a bank account.
- Staff types set the pay bands a person can have and the competencies they
  need. Archiving one cannot be undone in the portal, and staff who have it keep
  it.
- Staff status, invitation and archive actions read the record again first, and
  send nothing if someone else changed it. Editing a person, a staff type or a
  payout frequency that someone else changed asks whether to reload or save
  anyway. A save whose answer is lost is never sent again by itself.
- The visits list can show one person's visits, from a link on their profile. A
  button above the list removes the filter.
- Mock handlers for the staff endpoints, as the `staff` API group.

### Changed

- `PageHeader` takes a `titleAddon` (such as a status badge beside the title),
  and breadcrumb items can show an icon in place of their label while keeping
  the label for screen readers.
- `Switch` takes `ariaDisabled`, which blocks changes but keeps the switch
  focusable so a `DisabledReason` tooltip can explain why.
- `BlockingDialog` takes an `icon` to replace the default ban sign.
- `MetricCard` shows "–" (read as "Not available") when its value is missing,
  instead of 0.
- `Pagination` can stay visible with a single page (`alwaysShow`), and
  `NoResults` takes a custom `clearLabel`.
- Table filters gain a free text search kept in the URL.
- Every `Button` now shows the pointer cursor, except while disabled or busy.
- `MetricCard` takes a `hintHref`, which makes the whole card a link.
- `TextField` takes `suggestions` to offer while typing, and
  `CheckboxGroupField` takes a roomier `size="lg"`.
- The header and account menus show the admin's photo when they have one, and
  initials otherwise.
- Session Management can name "Password changed" as the reason a session ended.
- A carer's bank account is now read only in Staff Management. Carers add their
  own account in the app.

### Removed

- The Staff Management form for editing a carer's bank details, and the choice
  of payout day and start date, because the API does not support them.

### Fixed

- The label of the selected tab no longer disappears on hover in pill style tabs
  (tenant, patient and staff details).
