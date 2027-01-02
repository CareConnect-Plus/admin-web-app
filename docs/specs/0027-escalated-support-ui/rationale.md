# 0027. Escalated support tickets for the platform team: the reasoning

Build details are in [index.md](index.md).

## Context

The platform's ticket pages were built before anyone designed them. Oluwaseun
Jayeoba authorized that on 2026-12-30, on stub data. They were connected to the
real API on 2027-01-02. The spec recorded assumptions and said a decision was
still owed.

Scope feature 32 describes one queue, for the organisation's own support agents.
The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4604:121440`) draws a second queue
for Super Admins, and the API has separate endpoints for it under
`/sys/support`.

The two queues hold linked tickets with different rules. The platform side has
its own statuses, its own deadline and its own people, and it spans every
organisation. An action on one side can change the other, and the contract
explains only one direction. There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: One shared support feature for both portals

Build one list and one ticket page that change with the portal.

**Pros**:

- Less repeated screen code.

**Cons**:

- The records, statuses, permissions and actions differ, so most parts would
  need a switch.
- A mistake in a switch could show one organisation's controls or data to the
  wrong people.

### Option 2: A separate platform queue, with search added

Keep its own pages, types and API calls. Share only the saving rules and the
form hooks.

**Pros**:

- Matches the Figma, the API and the permission modules.
- Already built and tested, apart from search.

**Cons**:

- Two similar screens to keep alike by hand.

## Rationale

The API treats these as two different records, so the code does too. What must
never differ is how a save behaves, and that part is shared. This keeps the
risky logic in one place and leaves the screens simple.

Smaller choices:

- **Search is added.** The queue spans every organisation, so finding one ticket
  by paging is slow, and the API already supports it.
- **Anyone with write access may act.** It is the same rule as spec 0016, for
  the same reason.
- **Only yourself when the directory is refused.** You can still take a ticket,
  which keeps work moving until the backend offers a list. Hiding Assign came
  second, and lost because nobody could then take over a ticket already in
  progress.
- **The sidebar says Support.** It follows the Figma. The permission module
  keeps its contract name, Support & Escalation.
- **Taken as slips in the Figma**: an Escalate to L3 button on a resolved ticket
  that is already at L3, "L1 self service" as an engineer, and one ticket shown
  under two organisations.
