# 0033. Admin profile, an admin's own account

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins can change their photo and password, turn emailed sign in codes on
or off, and see where they are signed in, all on one page. Tenant admins see
their details only, because the backend has no profile endpoints for them yet.
The page is built and connected. This spec confirms that build, adds four short
texts so nobody weakens their sign in or signs out their other devices without
knowing it, and closes three gaps in what shows when an answer is lost or a
value is missing.

## Requirements

**User stories**:

- As a Super Admin, I want to change my photo and password, so that my account
  is recognisable and safe without asking another admin.
- As a Super Admin, I want to choose whether sign in asks for an emailed code,
  and know what I give up when it does not.
- As a Super Admin, I want to see where my account is signed in, so that I can
  spot a device I do not know.
- As a tenant admin, I want to see my details and know what can be changed, and
  by whom.

**Acceptance criteria** (_new_ and _changed_ mark what this spec added to the
first build). AC-3 to AC-10 hold on the platform portal only:

- **AC-1**: Any signed in admin, whatever their role, opens `/profile` from View
  profile in the header menu and sees their first name, last name, email, role
  and photo. The four details cannot be edited.
- **AC-2**: The header names the page "Profile".
- **AC-3**: A valid photo shows as a preview until Save Changes. A wrong type,
  an unreadable file, an image over 800 by 400 pixels or a file over 2 MB is
  refused with a message, and nothing is sent. Cancel drops the preview. A saved
  photo also shows in the header and the account menus.
- **AC-4**: A new password needs 12 to 72 characters with an upper case letter,
  a lower case letter, a number and a special character, must differ from the
  current one, and must match its confirmation. Each problem shows on its field,
  including the server's own refusals. The lock after too many wrong passwords
  shows as a toast, because it belongs to no field. On success the fields clear
  and a toast says the other devices were signed out.
- **AC-5**: The email authentication switch always shows the server's setting.
  It moves only after a correct emailed code, both ways. Cancel leaves it as it
  was. A wrong code says so, with the tries left, and clears the code. Too many
  wrong codes, or a code that can no longer be used, closes the dialog and says
  what the setting is now (AC-9).
- **AC-6**: A new code can be sent once the server's wait is over, until the
  server allows no more.
- **AC-7** _(changed)_: The page lists up to 10 logins, open and ended, with the
  device, IP address and sign in time. This device and the logins still open are
  marked. A missing device, IP address or sign in time is named as unknown or
  not recorded, never left blank. The list has no actions.
- **AC-8**: When the server makes the codes compulsory, the switch is blocked
  and says why.
- **AC-9** _(changed)_: When no answer comes back, the page never claims success
  or failure it does not know. A password or photo says it could not be
  confirmed. After a lost photo answer the profile is read again, and the header
  shows the same photo as the page. A code check reads the setting again and
  believes that. When a code can no longer be used, the setting is also read
  again first: the message says whether it changed, or that this could not be
  confirmed if that read fails.
- **AC-10** _(new)_: When the code would turn email authentication off, the
  dialog also warns that from then on the password alone signs you in. The
  warning does not show when turning it on.
- **AC-11** _(changed)_: The Password card says, before anything is typed, that
  saving signs you out on your other devices.
- **AC-12** _(changed)_: The logins card describes the list and promises no
  alerts.
- **AC-13** _(changed)_: A tenant admin sees AC-1 with no control that changes
  anything, and no profile call is made. A line under the details, inside the
  card, says they cannot be changed here yet and who can change the role.
- **AC-14**: Leaving the page with an unsaved photo or password does not ask
  first.

## Decision

**Chosen option**: Option 2: Keep the build and say what each change does

Keep the page as built, on the platform portal's real endpoints, and add the
missing warnings as text, not as extra steps.

**Exact wording** (new or changed text):

| Where                                                       | Text                                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Code dialog, turning off                                    | "Once this is off, your password alone will sign you in."                                                          |
| Password card                                               | "Enter your current password to change your password. Saving signs you out on your other devices."                 |
| Logins card                                                 | "Devices that have signed in to your account recently."                                                            |
| Personal Info card, tenants, a muted line under the details | "These details cannot be changed here yet. An admin who manages access in your organisation can change your role." |
| A login with no time                                        | "Sign in time not recorded"                                                                                        |
| Code ended, setting unknown                                 | "We could not confirm if email authentication was changed"                                                         |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: nothing new is stored by the app. The server owns `MyProfile`
and `MyLogin` (`features/profile/types.ts`). The signed in admin in Redux
(`AdminUser`) carries `avatarUrl`, so the header can show the photo.

**API surface** (all under `/api/v1/admin`, bearer token, any platform role):

| Endpoint                  | Method | Input                                               | Output                                                                | Key errors                                                                                                       |
| ------------------------- | ------ | --------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/sys/profile`            | GET    | none                                                | `MyProfile`                                                           | 401                                                                                                              |
| `/sys/profile/logins`     | GET    | none                                                | up to 10 `MyLogin`, this device first                                 | 401                                                                                                              |
| `/sys/profile/photo`      | POST   | form field `file`                                   | `MyProfile`                                                           | 400 `INVALID_IMAGE`, `IMAGE_TOO_LARGE` · 413 `FILE_TOO_LARGE`                                                    |
| `/sys/profile/password`   | POST   | `currentPassword`, `newPassword`, `confirmPassword` | 204                                                                   | 400 `INCORRECT_PASSWORD`, `PASSWORDS_DO_NOT_MATCH`, `WEAK_PASSWORD`, `PASSWORD_REUSED` · 429 `TOO_MANY_ATTEMPTS` |
| `/sys/profile/mfa`        | POST   | `enabled`                                           | `Challenge`                                                           | 409 `NO_CHANGE`, `MFA_COMPULSORY`                                                                                |
| `/sys/profile/mfa/verify` | POST   | `challengeId`, `code`                               | `MyProfile`                                                           | 400 `INVALID_CODE`, `CODE_EXPIRED`, `CHALLENGE_INVALID` · 429 `TOO_MANY_ATTEMPTS`                                |
| `/auth/mfa/resend`        | POST   | `challengeId`                                       | a new `Challenge` that replaces the old one                           | 400 `CHALLENGE_INVALID` · 429 `RESEND_TOO_SOON`, `RESEND_LIMIT`                                                  |
| `/auth/me`                | GET    | none                                                | name, email, role and `avatarUrl`; the only source on the tenant side | 401                                                                                                              |

**Value sourcing**:

| Action               | Value                         | Source                                                                                                |
| -------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Open the page        | Which version to show         | `user.portal` from `/auth/me`                                                                         |
| Open the page        | First and last name           | `fullName`: the first word, then the rest. From `/sys/profile`, or `/auth/me` while that loads        |
| Open the page        | Email, role, photo            | `/sys/profile`, or `/auth/me` while that loads and for tenants                                        |
| Save a photo         | The new photo                 | `avatarUrl` in the answer, stored in the query cache and in Redux                                     |
| Change password      | The shortest length, 12       | The sign in rule (spec 0002 AC-3)                                                                     |
| Change password      | The longest length, 72        | `LIMITS.password.max`, from the API description                                                       |
| Open the switch      | On or off, and blocked or not | `mfaEnabled` and `mfaCanBeTurnedOff` from `/sys/profile`                                              |
| Ask for a code       | On or off being asked for     | The opposite of `mfaEnabled` at the click, kept with the challenge as `enabled`                       |
| Show the code dialog | Whether to warn (AC-10)       | That same `enabled`: warn when it is false                                                            |
| Show the code dialog | Masked email, wait, resends   | `maskedEmail`, `resendAvailableInSeconds`, `resendsRemaining` on the challenge                        |
| A wrong code         | Tries left                    | `details.attemptsRemaining`                                                                           |
| List the logins      | Order, device, IP, time       | The API's order, then `device`, `ipAddress` and `signedInAt`, shown by `formatDateTime` in Lagos time |
| List the logins      | This device, Active now       | `current` and `active`                                                                                |

**Key invariants**:

- The switch never shows a state the server has not confirmed.
- A password change is never sent again by itself.
- Passwords and codes never reach Redux, the URL, storage or production logs.
- Tenant admins never call `/sys/profile`.
- The server alone decides which devices are trusted ("Remember for 30 days",
  spec 0002). The app clears no stored trust here. A password change makes the
  server forget every other device, so those are asked for a code again while
  codes are on.

**Security model**: each admin reaches only their own account, because no call
takes an admin id. No permission is needed and nothing is hidden by role. The
server checks the current password, the code, and the limits on tries. The photo
link needs no token, so anyone who has the link can open the photo. Names,
emails, photos and IP addresses are personal data under the Nigeria Data
Protection Act. Recording these changes in the audit log is the backend's job.

**Configuration required**: none. `NEXT_PUBLIC_API_REAL` takes the `profile`
group.

**Critical test scenarios**:

- Turning it off shows the warning, then a code turns it off and the next sign
  in asks for no code, verifies **AC-5**, **AC-10**
- Turning it on shows no warning, verifies **AC-10**
- A lost answer to a password change claims nothing, verifies **AC-9**
- A lost answer to a code check shows the setting the server has, verifies
  **AC-9**
- A lost answer, then a failed read, then a retry that says the code is used:
  the page does not say "not changed", verifies **AC-9**
- A photo whose answer was lost but was saved shows in the header too, verifies
  **AC-9**
- A tenant admin sees the line under their details, no control, and makes no
  profile call, verifies **AC-13**
- The server makes codes compulsory: the switch is blocked with its reason,
  verifies **AC-8**

## Build plan

1. [x] Profile calls, queries, types and mock handlers on the platform portal,
       satisfies **AC-1**, **AC-3** to **AC-8**
2. [x] Photo upload, shared with the header, satisfies **AC-3**
3. [x] Password change with refusals on their fields, satisfies **AC-4**,
       **AC-9**
4. [x] Email authentication switch and code dialog, satisfies **AC-5**,
       **AC-6**, **AC-8**, **AC-9**
5. [x] Logins list, satisfies **AC-7**
6. [x] Page route, header label, details only view for tenants and no leave
       prompt, satisfies **AC-1**, **AC-2**, **AC-13**, **AC-14**
7. [x] When a code ends, read the setting again before saying anything
       (`useEmailAuthController`), satisfies **AC-5**, **AC-9**
8. [x] After a lost photo answer, update the header's photo from the profile
       read again (`useProfilePhotoController`), satisfies **AC-9**
9. [x] Name a missing sign in time in the logins list, satisfies **AC-7**
10. [x] Warn in `VerifyCodeDialog` when `enabled` is false, as part of the
        dialog's description so screen readers say it on opening, satisfies
        **AC-10**
11. [x] The Password, logins and tenant card texts, and remove the `email` prop
        that `SignInsSection` no longer needs, satisfies **AC-11**, **AC-12**,
        **AC-13**

## Consequences

**Positive**:

- Super Admins look after their own account with no help.
- The two changes with side effects say so before they happen.
- Nothing on the tenant page pretends to save.

**Negative / tradeoffs**:

- Tenant admins cannot change a photo or password here until the backend adds
  their endpoints.
- A Super Admin may choose a weaker sign in. Only the server can forbid that.
- Three texts no longer match the Figma.
- Someone who leaves the page by accident types a new password again.

**Neutral**:

- The logins show an IP address where the Figma draws a place, because the API
  sends no place.
- Logins are ended in Session Management (spec 0008), not here.

## Follow-up

- [ ] Ask the backend for `/tenant/profile` with the same calls. The tenant page
      then shows the same cards, and AC-13 is replaced.
- [ ] Ask the backend whether turning codes off and on again keeps the devices
      trusted by "Remember for 30 days".
- [ ] Ask the backend whether unusual activity alerts are sent. If so, the Figma
      wording can return.
- [ ] Ask product whether Super Admins should be allowed to turn codes off in
      production. `mfaCanBeTurnedOff` already supports a no.
- [ ] Try the page against the real backend. So far it ran on mock data only.
