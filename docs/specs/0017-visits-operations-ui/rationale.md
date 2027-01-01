# 0017. Visits & Operations: the reasoning

Build details are in [index.md](index.md).

## Context

Visits & Operations was built before anyone designed it. Oluwaseun Jayeoba
authorized that on 2026-12-27, first on stub data. It was connected to the real
API on 2027-01-01. The spec recorded assumptions and said a proper decision was
still owed.

Two descriptions of this module disagree. Scope features 18 and 19, from the
FRD, describe a clinical command centre: Red Zone alerts, acknowledgement with a
note, biometrics and supervisor approval. The Figma describes watching visits:
GPS check in and out, liveness checks and contacting the carer. The live API
serves the second. Its one incident map endpoint says it returns fixed sample
data.

The people on these screens are often alone at home with a carer. A carer who
never arrives, or is not who they say they are, is the failure that matters
most. The built screens showed both, but quietly: an overdue visit only under
All, and a failed check as a small red dot.

The records are health data, covered by the Nigeria Data Protection Act. There
is one developer and a deadline at the end of January 2027.

## Options considered

### Option 1: Ratify it exactly as built

Accept the screens and raise every gap with the backend.

**Pros**:

- No more work, and the screens match the design.

**Cons**:

- Overdue visits and new liveness concerns stay easy to miss, and the Active
  figure counts visits that are over.

### Option 2: Keep it and add the safety pieces

Keep the structure, add small pieces that draw attention to trouble, and move
what the API cannot support into other features.

**Pros**:

- Covers the real risks now, in small steps that can each ship alone.

**Cons**:

- Differs from the Figma in five places, and needs a rule for idle sessions.

### Option 3: Build the FRD's command centre on mocks

Add Red Zone pins, acknowledgement and biometrics now, and wait for endpoints.

**Pros**:

- Matches the scope as first written.

**Cons**:

- No design and no data. An alert screen showing invented data is dangerous in
  itself, and it would likely miss the deadline.

## Rationale

Option 2 fits what exists. The Figma and the API agree with each other, so
following the FRD here would mean building against nothing. The gaps that could
hurt someone are about noticing, not about missing data, so small additions
close them.

Oluwaseun Jayeoba made these choices on 2027-01-01:

- **Overdue gets a tab but no fifth card.** The suggestion was both. A tab keeps
  the Figma's four cards, but an admin must open it to notice.
- **One load for every area.** Asking the API for one area would hide concerns
  in the others. Counting on screen follows from it, and keeps the figures and
  pins in step. The other way was a second call for the whole map.
- **Refresh while hidden, for 30 minutes.** Admins keep the map open behind
  other work, so stopping at once would miss concerns. Never stopping could keep
  an unattended session alive, against the scope's 30 minute idle rule.
- **Keep old visits under a red banner.** Removing them would take away phone
  numbers and addresses during an outage, when they may be needed most.
- **Call only.** WhatsApp would move talk about patients outside the system.
- **Free map tiles.** They need no account, and pins survive a failure. A paid
  provider can follow.
- **Shifts stay out.** They need their own dialogs, rules and design.

Settled while writing:

- **Notices sit in the page, not in a toast.** The project's toasts have no
  button, and a notice must close itself when the concern ends. The other way
  was to add actions to `notify`.
- **Checked out comes before liveness concern.** Each visit then counts once,
  and nobody is told to call a carer who has left.
- **`BroadcastChannel` shares the last activity.** An admin busy in another
  portal tab is not idle. Browser storage would also work, but leaves a record
  behind.

Added after a cross check by another model on 2027-01-01:

- **The idle limit follows the session.** An admin can set a session's limit
  below 30 minutes, and a fixed 30 would then keep it alive too long.
- **Notices outlive a visit to another page.** Leaving the map to read a record
  is normal, and must not swallow a concern that starts meanwhile.
