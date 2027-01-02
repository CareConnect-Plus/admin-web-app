# 0016. Support tickets for an organisation: the reasoning

Build details are in [index.md](index.md).

## Context

The Support pages were built before anyone designed them. Oluwaseun Jayeoba
authorized that on 2026-12-26, on stub data. They were connected to the real API
on 2027-01-02. The spec recorded assumptions and said a decision was still owed.

The sources disagree about what a ticket is. Scope feature 32 describes a queue
with priority, account type, a 48 hour amber flag and reopened tickets. The
Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4458:53295`) draws support levels, a
deadline for each ticket and an escalation to the platform team. The live API
agrees with the Figma, and has no field for any of the scope's four ideas.

The Figma also draws a box for writing to the requester, but nowhere to read the
answer. The scope asks for the conversation. The built page followed the Figma,
so an agent could ask a question and never see the reply there. The API gives
each ticket a `conversationId` and has an endpoint that opens a conversation.

Tickets can contain health and personal data about patients and carers in
Nigeria, so data protection rules apply. There is one developer and a deadline
at the end of January 2027.

## Options considered

### Option 1: Ratify it exactly as built

Keep the connected pages and change nothing.

**Pros**:

- No more work, and it matches the Figma.

**Cons**:

- Agents cannot see replies, so many tickets cannot be finished there.
- Finding one ticket means paging through the list.

### Option 2: Keep the Figma and API model, and add the conversation

Keep levels and deadlines. Add the conversation, search, an agent filter and one
warning.

**Pros**:

- Everything it needs is already in the contract.
- Covers the parts of the scope that agents need every day.

**Cons**:

- Adds parts the Figma does not draw.
- Relies on the server letting support agents open the conversation, which the
  contract does not say.

### Option 3: Rebuild around the scope's original model

Design priority, account type and reopening, and ask for the API and the Figma
to change.

**Pros**:

- Keeps every idea the product started with.

**Cons**:

- Waits on the backend and on design, and redoes much of a working build.
- Priority and deadlines would compete to say what is urgent.

## Rationale

The Figma and the API already agree, so the scope is what should move. A
deadline does the job of both priority and the 48 hour flag: it says what is
urgent, and the server keeps track of it. Option 3 would spend most of January
on a second way to say the same thing.

Option 1 fails on the main job. Support is a conversation, and a page that shows
half of it sends agents elsewhere. That is also why Support waits for the
conversation before release.

Smaller choices:

- **The conversation sits in the message card.** It is the closest to the Figma,
  and the reply is written beside what it answers. Tabs next to the audit log
  came second, and lost because they hide one of the two.
- **Checking every 30 seconds.** The contract has no live push. This feels
  current at a small cost, and it stops on a hidden tab.
- **Keeping loaded messages and adding new ones.** Reading every loaded page
  again came second. It is less code, but each new message would push the oldest
  one off the page while someone reads it.
- **The requester is known by their id.** The API marks messages as `mine`
  without saying what that means. Comparing the sender with the person who
  raised the ticket does not depend on the answer.
- **Resolving an escalated ticket stays possible.** The organisation may have
  fixed the problem itself. The warning covers the unknown effect on the
  platform team.
- **Anyone with write access may act.** Cover for a colleague stays simple, and
  the audit log records who did it. The API states no stricter rule.
- **The server's order.** The app sees one page at a time, so sorting in the
  browser would give a wrong answer across pages.
- **The ticket's UUID in the link.** The API reads a ticket by `id`, not by its
  reference.
