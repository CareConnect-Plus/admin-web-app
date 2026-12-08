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

Search and filter every account on the platform (carers, patients, sponsors,
supervisors). **Done when:** the table shows name, email, account type, status,
and registration date; search updates as you type (300ms debounce) and asks for
at least 2 characters; status and type filters combine and live in the URL;
results show within 2 seconds against the API.

- [ ] `/develop user directory`

### 10. User profile & account actions

One account's full profile, its history, and the actions that change its status.
**Done when:** the profile shows details and a full activity timeline (status
changes, reasons, acting admin); freeze needs a 20 char reason and unfreeze a 10
char reason; Freeze is disabled with a tooltip when the account is already
frozen; deactivate uses a double confirmation, is blocked for your own account,
and shows the pending payroll message when the API returns it.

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

### 12. Role management · in-progress · GA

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

### 13. Admin accounts · needs a decision

Super Admin creates admin accounts and assigns their roles. The FRD assumes this
(no self registration) but gives it no feature of its own, so confirm the
details with product. **Done when:** Super Admin can list admin users, create
one with a role, change an admin's role from their profile, and see lock and
TOTP enrolment status; unlocking a locked account works if product confirms it
belongs here.

- [ ] Design it (spec): `/architect admin accounts`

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
