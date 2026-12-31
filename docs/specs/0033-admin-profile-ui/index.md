# 0033 · Admin profile UI screens (both portals)

**Status**: Assumed **Date**: 2026-12-31 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What an admin may see and change on their own profile, and how. No scope row and
no spec covers it. Two Figma sections (`HlaydYbHqVVzmZTPkusjmm`, node
`4642:176808` for the tenant and `4642:159138` for the platform) draw the same
header account menu, profile page in two states and verification code dialog in
two states. No endpoint exists for a profile photo, a password change while
signed in, turning email codes on or off, or listing your own sign ins.

## Assumption built on

- The page is `/profile`, one shared page on both portals, opened from View
  profile in the header account menu. Any signed in admin may open it, whatever
  their role.
- The platform frames also draw the sidebar's account card with the email and a
  sign out icon. That card belongs to spec 0004 and is unchanged.
- UI only. Name, email and role come from the signed in admin. The photo, the
  email authentication setting and the sign ins come from
  `features/profile/stubs/profile.ts`, marked `// STUB:`.
- The API has one `fullName`. The first word shows as First name and the rest as
  Last name. All four details are read only, as drawn.
- A chosen photo shows as a preview until Save Changes. The Figma's limit is
  enforced as written: PNG or JPG, at most 800 by 400 pixels.
- A saved photo lasts until you leave the page. It does not reach the header
  avatar, which still shows initials.
- A new password follows the sign in password rule, must differ from the current
  one, and must match its confirmation.
- The verification code dialog belongs to the email authentication switch. It is
  asked for both to turn it on and to turn it off (off is not drawn).
- Open question: every sign in already asks for an emailed code (spec 0002), so
  what this switch changes is not settled.
- A new code can be sent after 60 seconds.
- Any 6 digits are accepted while stubbed, except `000000`, which shows the
  wrong code message.
- Cancel puts a card back to its last saved state.
- Taken as slips in the Figma: "personal detail" for "personal details", "Resend
  00:59" without "in", and the first letter of the masked email not being bold.
- Sizes and spacing follow the Figma. Colours, the page title, the badge, the
  switch and date formats follow `docs/design.md`.

## Code area

- `features/profile/`, `app/(admin)/profile/page.tsx`
- `features/shell/` (the account menu, and the header's label on this page)
- `features/permissions/routes.ts`

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A signed in admin on either portal opens the page from View profile in
  the header menu and sees their name, email and role, which they cannot edit.
- AC-2: The header names the page "Profile".
- AC-3: Choosing a valid image previews it and enables Save Changes. A wrong
  type, an unreadable file or an image over 800 by 400 is refused with a
  message. Cancel drops the preview.
- AC-4: A password change is refused with a message on the field until all three
  values are valid. On success the fields clear and a toast confirms.
- AC-5: The email authentication switch changes only after a correct code.
  Cancel leaves it as it was, and a wrong code says so and clears the code.
- AC-6: A new code can be asked for once the countdown ends.
- AC-7: The page lists where the admin is signed in and marks this session.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect admin profile` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
