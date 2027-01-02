# 0011. Clinical Management: the reasoning

Build details are in [index.md](index.md).

## Context

The five clinical screens were built before anyone designed them. Oluwaseun
Jayeoba authorized that on 2026-12-26, when no clinical endpoint existed. The
spec recorded assumptions read off the Figma and said a proper decision was
still owed. The endpoints are now live, and they answer some of those
assumptions differently.

The differences sit on the actions that matter most. The Figma draws one
"Acknowledge" button for a drug interaction, but the API needs to know whether
the carer may give the dose. The Figma closes a missed dose after a follow up,
but the API has no such state. Sign off needs a higher permission than the
screens ask for. Some things the Figma shows, such as the incident photo, have
no source at all.

These are health records of vulnerable people, covered by the Nigeria Data
Protection Act, and two of the notes go straight to a carer on a visit. A wrong
click here can lead to a harmful dose. There is one developer and a deadline at
the end of January 2027.

## Options considered

### Option 1: Connect the screens exactly as drawn

Map the API onto the Figma and fill the gaps with fixed values, such as treating
Acknowledge as Approve.

**Pros**:

- Least work, and the screens match the design.

**Cons**:

- The portal would make a clinical decision for the clinician.
- It would show states, such as Closed, that nothing supports.

### Option 2: Keep the structure and change the clinical actions

Keep the five pages and their layout. Follow the API where it needs more, and
add a few safety steps.

**Pros**:

- Every decision is explicit, and every value on screen has a source.
- Built page by page on patterns the portal already has.

**Cons**:

- Several pieces are not in the Figma, and some checks are only best effort.

### Option 3: Wait for a new design and a fuller API

Hold the module until the Figma is redrawn, and attachments and conflict errors
exist.

**Pros**:

- The cleanest result, with rules enforced by the server.

**Cons**:

- No control over the timing, and likely to miss the deadline.

## Rationale

Option 2 fits because the structure was never the problem. The five pages match
the five groups of endpoints. What was wrong was a handful of actions, and each
can be fixed on its own.

The choice between Approve and Withhold starts empty, because a default would be
a clinical opinion held by the software. Only Approve asks again, since that is
the outcome that can harm, and a carer waiting on Withhold should not wait
longer.

A second clinician is stopped, not asked, on a clinical decision. Replacing a
colleague's medication decision from a stale page is never the right default.
Schedules and limits can safely be changed again, so those ask, as People & Care
and Tenant management do.

The timer covers eMAR only. That is the one page where someone is standing with
a patient, waiting. A timer on every page was the other choice, and costs calls
without a matching need. Live updates for the whole portal belong to feature 17.

The dose, follow up and attachment gaps are shown honestly rather than guessed.
Reading "follow up done" out of history text would break without warning when
the backend changes a word.

### What changed from the recorded assumption

| Assumed on 2026-12-26                            | Now                                            |
| ------------------------------------------------ | ---------------------------------------------- |
| Five pages under `/clinical/*`, from the Figma   | Holds                                          |
| Every write control needs Write                  | Sign off and thresholds need Configure         |
| One Acknowledge button                           | Approve or Withhold, with no default           |
| A follow up closes a missed dose                 | Notes add to the history, and nothing closes   |
| Device IDs must match their type's prefix        | Dropped. The server checks that the ID is free |
| Inactivity of 1 to 168 hours                     | 1 to 720 hours, from the API                   |
| Note minimums of 20 and 10, overdue days 1 to 30 | Hold, still our own rules                      |
| A review note can be saved without completing    | The note completes the review                  |
| The review cycle can be changed                  | Read only, as the API fixes it                 |
