# Access & people

Sign in, the shell, KYC, user accounts, roles, admin accounts, and supervisors
(FRD F-AD-01 to F-AD-05). Back to [index](index.md).

## Slice 1: Sign in to a KYC decision (the walking skeleton)

The thinnest real thread: sign in, land in the shell, open the KYC queue, decide
one submission. It proves auth, permissions, the API layer, and the design
system connect.

### 5. Admin sign in with TOTP · in-progress · GA

Email and password, then a 6 digit authenticator code, then a session. The first
strand of the tracer. **Done when:** valid credentials prompt for the TOTP code;
a correct code lands you on a home suited to your role; wrong password, expired
code, and locked account each show the FRD message; password rules (12 chars,
upper, lower, digit, special) are checked on the form; logout from any screen
ends the session at once; there is no SMS option anywhere.

- [x] Design it (spec): `/architect admin sign in with TOTP`
- [x] Build it: `/develop admin sign in with TOTP`
    - [x] First build (stubbed UI, then moved onto `authApi` by spec 0006): both
          steps, validation, focus, keyboard pass
    - [x] Real contract: mock handlers on the real codes, platform route
          `/platform/sign-in`, portal and remember device, redirects by portal
          (AC-1, AC-4, AC-8, AC-16, AC-19)
    - [x] Errors: credentials codes, "Check your email" step, code errors, back
          to login (AC-5 to AC-7, AC-9 to AC-12, AC-15)
    - [x] Resend and dev code: countdown, resend, stale and concurrent calls,
          `devCode` in the console (AC-13 to AC-15a)
    - [x] Keyboard pass on both routes, then sign in on the dev server (AC-17,
          AC-18)
    - [x] Portal switch: each sign in page links to the other under the button,
          carrying `next` but not the email (AC-1, AC-1a, AC-18)
- [ ] Verify it: `/check verify admin sign in with TOTP`
- [x] Test it: `/test admin sign in with TOTP`
- [x] Review it (fresh model): `/check review admin sign in with TOTP`
- [x] Document it: `/document admin sign in with TOTP` spec
      [0002](../specs/0002-admin-sign-in-totp/index.md) · code in
      `features/auth/`, `app/sign-in/`, `app/platform/sign-in/`,
      `components/ui/alert.tsx`

### 6. App shell & role aware navigation · done

The frame every screen lives in: a sidebar grouped by the FRD epics, a header
with the admin's name and role, logout, and a home page. **Done when:** the
sidebar shows only the sections your role may open; the header shows name, role,
and logout; unknown routes show not found and forbidden routes show access
denied; the layout works at laptop widths and fully by keyboard.

- [x] Design it (spec): `/architect app shell & role aware navigation`
- [x] Build it: `/develop app shell & role aware navigation`
    - [x] Portal on the session, Platform permissions, portal scoped route map,
          and the tests that change (AC-1 to AC-4)
    - [x] Nav config, visibility and active item helpers (AC-5 to AC-7)
    - [x] Thin thread: sidebar, header, account menu with Sign out, fade moved
          into the shell (AC-8 to AC-12, AC-14, AC-14a)
    - [x] Home welcome, section tabs, coming soon pages, header tool stubs
          (AC-13, AC-17 to AC-19)
    - [x] Drawer below 1024px, branded not found, keyboard pass (AC-15, AC-16,
          AC-20)
- [x] Verify it: `/check verify app shell & role aware navigation`
- [x] Test it: `/test app shell & role aware navigation` spec
      [0004](../specs/0004-app-shell-navigation/index.md) · code in
      `features/shell/`, `app/(admin)/`, `features/permissions/`

### 7. KYC queue

The KYC officer's work list, oldest submission first, so carers who have waited
longest are seen first. **Done when:** the queue lists submissions oldest first
with carer name, submission date, and NIN and BVN results; clicking a row opens
the submission; empty, loading, and error states render.

- [ ] `/develop KYC queue`

### 8. KYC submission review & decision · needs a decision

Review a carer's documents inline, set a status on every section, then approve,
reject, or ask for more documents. Completes the Slice 1 thread. **Done when:**
images open inline with zoom and PDFs open in an embedded viewer; decision
controls stay disabled until every section has a status; Approve is disabled
with a tooltip when NIN or BVN failed; Reject and Request Additional Documents
need a 20 to 500 char reason; after a decision the queue updates and the
submission shows its new status, including the reapplication date when rejected.

- [ ] Design it (spec): `/architect KYC submission review & decision`

## Slice 2: User management

### 9. User directory

Search and filter the accounts that no other section lists, such as sponsors.
Carers and supervisors are in Staff management (43), patients in People & Care
(37). **Done when:** the table shows name, email, account type, status, and
registration date; search updates as you type (300ms debounce) and asks for at
least 2 characters; status and type filters combine and live in the URL; results
show within 2 seconds against the API.

- [ ] `/develop user directory`

### 10. User profile & account actions

The full profile, history and status actions of an account from the user
directory (9). Staff profiles are in Staff management (43). **Done when:** the
profile shows details and a full activity timeline (status changes, reasons,
acting admin); freeze needs a 20 char reason and unfreeze a 10 char reason;
Freeze is disabled with a tooltip when the account is already frozen; deactivate
uses a double confirmation, is blocked for your own account, and shows the
pending payroll message when the API returns it.

- [ ] `/develop user profile & account actions`

## Slice 3: Governance

### 11. Session safeguards · needs a decision · GA

Thickens the auth strand: the 30 minute inactivity timeout, the 4 hour cap, and
the "new login from another location" ending, each explained clearly to the
admin. **Done when:** 30 minutes idle returns you to sign in, with a warning
shortly before; the 4 hour cap ends the session the same way; a session ended by
another login shows the FRD message; a role change shows "Your role permissions
have been updated." and refreshes what you can see.

- [ ] Design it (spec): `/architect session safeguards`

### 12. Role management · done · GA

Super Admin and Tenant Admin build roles from a Read, Write and Configure
matrix, on both portals, to the Figma frames. **Done when:** an admin who may
configure access can list, create, edit, activate or deactivate, and delete
roles; saving with no permission shows "Please select at least one permission
before saving."; deleting an assigned role is blocked with the user count; built
in roles show their controls blocked with a reason; changing your own role warns
before you lose access. (Clone, a summary before save, and the "being edited by"
warning moved to feature 34.)

- [x] Design it (spec): `/architect role management`
- [x] Build it: `/develop role management`
    - [x] Thin thread: the role list with stat cards, tabs, search, cards,
          pagination, avatars and every state (AC-1 to AC-4, AC-20)
    - [x] Role details read path, admins dialog, route entries and `<Can>`
          (AC-11, AC-12, AC-16, AC-18)
    - [x] Matrix rules, create and edit forms with discard prompt and built in
          block (AC-5 to AC-10, AC-15)
    - [x] Status switch, delete flows, and self lockout with permission refresh
          (AC-13 to AC-15, AC-17)
    - [x] Fidelity pass against the Figma frames at 1440 wide (AC-19)
    - [x] Viewer fixture `viewer@careconnect.test` for the read only verify
          steps (AC-16)
- [x] Verify it: `/check verify role management`
- [x] Test it: `/test role management`
- [x] Review it (fresh model): `/check review role management`
- [x] Document it: `/document role management` spec
      [0007](../specs/0007-role-management/index.md) · code in
      `features/roles/`, `app/(admin)/roles/`

### 35. Session management · in-progress · GA

Super Admin and Tenant Admin see who is signed in under Settings, open one
session, override its idle timeout, and terminate it, on both portals, to the
Figma frames and the live sessions API. **Done when:** the list shows stat
cards, All, Active and Inactive tabs, search, an ended status filter and
pagination, refreshing every 30 seconds; details show the session, a timeout
override from 5 to 720 minutes and Terminate with a confirm; your own session is
marked and cannot be ended; readers see no controls; ended sessions show why
they ended; the app wide toast matches its frame.

- [x] Design it (spec): `/architect session management`
- [x] Build it: `/develop session management`
    - [x] Thin thread: snapshot refresh, `sessions` mock group, API and queries,
          list page with stat cards and table (AC-1, AC-3, AC-21, AC-22)
    - [x] List controls, states and refresh: tabs and filter sync, search,
          pagination, empty, no results, error, 30 second refetch (AC-2, AC-4 to
          AC-9)
    - [x] Details, terminate and timeout: read path, ended view, confirm dialog,
          timeout form, permissions and every failure path (AC-10 to AC-18)
    - [x] Toast and fidelity pass against the Figma frames at 1440 wide (AC-19,
          AC-20)
- [ ] Verify it: `/check verify session management`
- [x] Test it: `/test session management`
- [x] Review it (fresh model): `/check review session management`
- [ ] Document it: `/document session management` spec
      [0008](../specs/0008-session-management/index.md) · code in
      `features/sessions/`, `app/(admin)/settings/sessions/`

### 36. Tenant settings access · in-progress · GA · from spec 0009

The built in Tenant Admin opens every Settings page on the tenant portal, as the
backend allows, and platform session changes need configure. **Done when:** the
built in Tenant Admin sees and opens Roles, Admins, Sessions and the other
Settings pages; a custom or inactive tenant role sees none of them; write or
configure also grants read; a platform admin without configure sees sessions
read only; the mocks refuse what the backend refuses.

- [x] Design it (spec): `/architect tenant settings access`
- [x] Build it: `/develop tenant settings access`
    - [x] Thin thread: added grants for the built in Tenant Admin, the 11 tenant
          modules, fixtures (AC-1 to AC-3, AC-6, AC-7)
    - [x] Implied read and the deny path for custom and inactive tenant roles
          (AC-2, AC-4, AC-5)
    - [x] Platform session changes need configure, the auditor login, the role
          writes pin test (AC-8 to AC-10)
    - [x] Mock 403 gates through `requirePermission`, spec amendments, full
          checks (AC-11 to AC-14)
- [ ] Verify it: `/check verify tenant settings access`
- [x] Test it: `/test tenant settings access`
- [x] Review it (fresh model): `/check review tenant settings access`
- [x] Document it: `/document tenant settings access` spec
      [0009](../specs/0009-tenant-settings-access/index.md) · code in
      `features/permissions/`, `features/sessions/`, `mocks/`

### 13. Admin accounts · in-progress · assumed decision (spec 0028)

Super Admin creates admin accounts and assigns their roles. The FRD assumes this
(no self registration) but gives it no feature of its own, so confirm the
details with product. **Done when:** Super Admin can list admin users, create
one with a role, change an admin's role from their profile, and see lock and
TOTP enrolment status; unlocking a locked account works if product confirms it
belongs here.

- [ ] Design it (spec): `/architect admin accounts`
- [ ] Build it: `/develop admin accounts`
    - [x] Admin Management UI screens with stub data (list, filters, add,
          detail, change role, suspend, deactivate, invitations)
    - [x] The same screens for tenant admins, with their own roles and data
    - [x] Platform portal connected to `/sys/admins`: list, figures, filters,
          detail, invite, edit, status now or later, invitations
    - [ ] Tenant portal connected to `/tenant/admins` (waits for its detail,
          summary, status and cancel invitation endpoints)
- Spec: [0028](../specs/0028-admin-management-ui/index.md), assumed decision,
  owes ratification · code in `features/admins/`

### 39. Tenant management · in-progress · GA · from spec 0029

Super Admins provision care organisations and manage their records,
subscriptions, payments and access, on the platform portal only. **Done when:**
a Super Admin can find, provision and edit a tenant, change its plan, limits and
features, extend its renewal, record a payment, and suspend, reactivate or
deactivate it; a save that takes something away asks first; a change by someone
else is never overwritten without asking; a lost payment answer is checked, not
sent again; an admin who may only view sees no action.

- [x] Design it (spec): `/architect tenant management`
- [x] Build it: `/develop tenant management`
    - [x] First build: list, record, provision, edit, configure, extend, suspend
          and deactivate, connected to the API (AC-1 to AC-3, AC-9 to AC-11)
    - [x] Safer saves: typed name, read only once deactivated, clash check, loss
          dialog (AC-7, AC-8, AC-13 to AC-15, AC-18)
    - [x] Plan change in the configuration panel (AC-6)
    - [x] Record Payment, with the lost answer check (AC-16, AC-17)
    - [x] Provision behind both permissions, needed fields on edit, search
          (AC-4, AC-5, AC-12)
- [ ] Verify it: `/check verify tenant management`
- [x] Test it: `/test tenant management`
- [x] Review it (fresh model): `/check review tenant management`
- [x] Document it: `/document tenant management`
- Spec: [0029](../specs/0029-tenant-management-ui/index.md) · code in
  `features/tenants/`, `app/(admin)/tenants/`

### 42. Admin profile · in-progress · GA · from spec 0033

An admin's own account, at `/profile`. Super Admins change their photo and
password, turn emailed sign in codes on or off, and see their logins. Tenant
admins see their details only, until the backend has profile endpoints for them.
**Done when:** a Super Admin can do all four and is told the effect before
turning codes off or changing a password; the switch always shows the server's
setting; a lost answer never claims success or failure; a tenant admin sees no
control and is told what cannot be changed yet.

- [x] Design it (spec): `/architect admin profile`
- [x] Build it: `/develop admin profile`
    - [x] First build, connected to the API: photo, password, email
          authentication, logins, and the tenant view (AC-1 to AC-6, AC-8,
          AC-14)
    - [x] Lost answers and missing values: code ended, header photo, sign in
          time (AC-5, AC-7, AC-9)
    - [x] Warnings and wording on the cards and the code dialog (AC-10 to AC-13)
- [ ] Verify it: `/check verify admin profile`
- [x] Test it: `/test admin profile`
- [x] Review it (fresh model): `/check review admin profile`
- [x] Document it: `/document admin profile`
- Spec: [0033](../specs/0033-admin-profile-ui/index.md) · code in
  `features/profile/`, `app/(admin)/profile/`

### 43. Staff management · in-progress · GA · from spec 0012

Tenant admins add carers and supervisors, follow their records, control their
access, and define staff types, to the Figma frames and the live staff API.
Approving identity checks stays in 7 and 8. **Done when:** an admin who may
write can add, edit, suspend, reinstate and deactivate staff and manage
invitations, and a reader sees no controls; a future change can be cancelled;
deactivating asks twice; nobody silently overwrites someone else's change; the
bank account is read only; staff types control which pay bands can be chosen;
and the live API accepts every word the portal sends.

- [x] Design it (spec): `/architect staff management module`
- [ ] Build it: `/develop staff management module`
    - [x] Staff list, profile and activity log on the API (AC-1 to AC-3, AC-7,
          AC-12)
    - [x] Add, edit and invitations (AC-4, AC-6, AC-8 to AC-11, AC-13)
    - [x] Suspend, deactivate and reinstate, with scheduled changes and visits
          to reassign (AC-5, AC-14 to AC-18)
    - [x] Competencies, certificates, wallet and staff types (AC-19 to AC-25)
    - [ ] Live API pass with a tenant login, needed before release
- [ ] Verify it: `/check verify staff management module`
- [x] Test it: `/test staff management module`
- [x] Review it (fresh model): `/check review staff management module`
- [x] Document it: `/document staff management module`
- Spec: [0012](../specs/0012-staff-management-ui/index.md) · code in
  `features/staff/`, `app/(admin)/staff/`

### 46. Organization profile · in-progress · from spec 0032

A tenant admin sees their organisation's record, plan and limits on one page, at
`/settings`. CareConnect corrects the details, so the page is read only apart
from the photo. **Done when:** every value is real or a dash; a notice explains
the dashes until the backend sends the rest; the page says who can change the
details; losing access hides them at once; the contact and counts reach only the
built in Tenant Admin; and a changed photo also shows in the sidebar.

- [x] Design it (spec): `/architect organization profile`
- [ ] Build it: `/develop organization profile`
    - [x] The page on the API, in the Figma's layout (AC-1, AC-2, AC-7 to AC-10)
    - [x] The notice, the contact line and failed refreshes (AC-8, AC-11 to
          AC-13)
    - [ ] Live API pass with a tenant login, needed before release (AC-16)
    - [ ] Waits for the backend: the missing details and counts (AC-3, AC-14)
    - [ ] Waits for the backend: the photo, on the page and in the sidebar (AC-4
          to AC-6, AC-15)
- [ ] Verify it: `/check verify organization profile`
- [ ] Test it: `/test organization profile`
- Spec: [0032](../specs/0032-organization-profile-ui/index.md) · code in
  `features/settings/`, `app/(admin)/settings/`

### 34. Role editing extras · needs a decision · from spec 0007

The parts of role management that the Figma and the API do not cover yet: clone
a role, a summary grouped by category before save, and the "being edited by"
warning (which needs a lock endpoint). Confirm design and backend support first.
**Done when:** an admin can clone a role into a prefilled create form; a summary
shows before save; a second editor sees the "being edited by" warning.

- [ ] Design it (spec): `/architect role editing extras`

## Slice 4: Supervisors

### 14. Supervisor assignment & teams · needs a decision

Make a carer a supervisor, build their team, and revoke the role safely. **Done
when:** Assign Supervisor Role appears on the carer profile and is greyed with a
tooltip for carers who are not Active and KYC verified; the team picker needs at
least one carer and prompts on conflicts with the FRD wording; revoke needs a 10
char reason and offers a target supervisor for displaced carers; a Supervisor
Management table lists supervisors with team size and status.

- [ ] Design it (spec): `/architect supervisor assignment & teams`
