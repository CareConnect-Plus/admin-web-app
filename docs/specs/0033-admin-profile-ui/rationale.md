# 0033. Admin profile: the reasoning

Build details are in [index.md](index.md).

## Context

The profile page was built before anyone designed it. Oluwaseun Jayeoba
authorized that on 2026-12-31, on stub data. It was connected to the real API on
2027-01-02. The spec recorded assumptions and said a decision was still owed.

This page changes how an admin proves who they are. A Super Admin can reach
every care organisation on the platform, so a weak Super Admin sign in matters
more than any other. Turning emailed codes off leaves only a password, and
changing the password signs out every other device. The built page did both
without saying so first.

The sources disagree in places. The Figma (`HlaydYbHqVVzmZTPkusjmm`, nodes
`4642:176808` for the tenant and `4642:159138` for the platform) draws the same
page for both portals, but the API has it for the platform only. The Figma
promises email alerts about unusual activity, which the API docs never mention.
The API accepts an 8 character password, which the sign in form would refuse.

There is one developer and a deadline at the end of January 2027.

## Options considered

### Option 1: Ratify it exactly as built

**Pros**:

- No more work, and the text matches the Figma.

**Cons**:

- An admin can weaken their sign in, or lose work on another device, without
  being told.
- The page promises alerts that nobody has confirmed.

### Option 2: Keep the build and say what each change does

**Pros**:

- Covers the risks with four short texts and no new step.
- Small enough to finish in one sitting.

**Cons**:

- A warning can be ignored, and three texts leave the Figma.

### Option 3: Add steps and limits

Confirm before turning codes off or saving a password, or do not offer turning
codes off at all.

**Pros**:

- Hard to weaken an account by accident.

**Cons**:

- An emailed code already guards the switch, so a confirm step asks twice.
- Removing the option in the app alone protects nothing, because the API would
  still allow it.

## Rationale

Option 2 fits because both risky actions already have a real check: the emailed
code for the switch, and the current password for a new one. What was missing is
knowing the effect, and text solves that. If codes must stay on, the rule
belongs on the server, which already has a flag for it.

Smaller calls, and why:

- **Tenants see details only.** A control that fails, or pretends to save, is
  worse than none. The line under the details says so plainly. It names the role
  only, because that is all an organisation admin can change for another. The
  runner up was to build against a guessed tenant path.
- **The alert promise is removed.** A false security promise teaches people to
  wait for an email that never comes.
- **Ended logins stay in the list.** An ended login from an unknown device is
  what an admin most needs to notice. There is no Sign out per login, because
  the profile API has no call for it.
- **12 characters, not 8.** The sign in form refuses anything shorter, so a
  shorter password would lock its owner out.
- **No prompt on leaving.** A photo or a password takes seconds to redo, unlike
  a role's permissions.
- **Small slips in the Figma were corrected**: "personal detail" for "personal
  details", and "Resend 00:59" without "in".
