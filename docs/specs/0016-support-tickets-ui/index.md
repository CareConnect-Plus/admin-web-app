# 0016. Support tickets for an organisation

**Date**: 2027-01-02 **Status**: In Progress

## Summary

An organisation's admins answer support tickets at `/support`. Each ticket has a
level (L2 is the organisation's own team, L3 is the platform team) and a
deadline, called the SLA. The pages are built and connected to the API. This
spec confirms that build and adds what is missing: the conversation with the
person who raised the ticket, a search box, an agent filter and a warning before
you resolve a ticket the platform team has. Support is released only once these
are in and tried on the live API.

## Requirements

**User stories**:

- As a support agent, I want to see the tickets that need me and how close each
  deadline is, so that I answer the urgent ones in time.
- As a support agent, I want to read what the requester wrote back, so that I
  can solve the problem without leaving the ticket.
- As a support agent, I want to pass a confirmed bug to the platform team, so
  that the right people fix it.
- As an admin who may only read, I want to follow a ticket without controls I
  cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: The header's headset button links to `/support`, is tinted while you
  are in Support, and is hidden from admins without `SUPPORT.read`. Every
  `/support` page needs `SUPPORT.read`, on the tenant portal only. Support has
  no sidebar entry.
- **AC-2** _(changed)_: The list shows four figures (Open & In progress, SLA
  breached / At risk, Escalated to platform, Resolved), five status tabs, a
  level select, a search box, an agent filter, and the tickets, ten to a page.
  With no tickets at all it says "No support ticket yet". When the filters match
  nothing, it offers to clear them.
- **AC-3** _(changed)_: The tabs, level, search and agent combine, keep their
  state in the URL, and go back to the first page when changed. If the agents
  cannot be loaded, the filter says so and the rest of the list still works. A
  link that filters by an agent who is not in the list keeps the filter, shows
  "Unknown agent", and "All agents" clears it.
- **AC-4**: A row opens the ticket, with its status, subject, details, audit log
  and conversation. An escalated ticket also shows its reason and summary.
- **AC-5**: An Open ticket offers Escalate to L3, Assign Agent and Start
  Progress. An In progress or Escalated one offers Escalate to L3, Reassign
  Agent and Resolve Ticket. A Resolved one offers nothing. Without
  `SUPPORT.write` no action and no message box shows. Anyone with
  `SUPPORT.write` may act, whoever holds the ticket.
- **AC-6**: Assign and Reassign need an active admin of the organisation, and
  take a note of up to 500 characters. They do not change the status. Start
  Progress gives the ticket to you when nobody holds it.
- **AC-7**: Escalate to L3 needs a reason and a summary of 10 to 1,000
  characters. The ticket becomes Escalated at L3 and its deadline pauses. On a
  ticket already at L3 the button stays greyed out and says "Already escalated
  to L3".
- **AC-8**: Resolve needs a note of 10 to 1,000 characters, and the form says
  the note goes to the person who raised the ticket. The ticket becomes Resolved
  and shows the note and the time. This is final: there is no reopen, and a new
  problem needs a new ticket.
- **AC-9** _(changed)_: A message needs 1 to 2,000 characters. Once it is sent,
  it shows in the conversation, the box empties and the ticket is read again, so
  the page shows whatever status the API gave it.
- **AC-10**: An unknown ticket shows the not found page.
- **AC-11** _(new)_: The Conversation card loads with the ticket and shows the
  newest 20 messages, oldest at the top, each with its sender and time. The
  requester's messages sit on one side, and yours and your colleagues' on the
  other. "Show older messages" adds the 20 before them and keeps your place. A
  voice message shows as a label, because the API sends no sound file.
- **AC-12** _(new)_: While an unresolved ticket is open in a visible tab, the
  ticket and its conversation are read again every 30 seconds, and also on
  return to the tab. A refresh never removes a loaded message, never clears what
  you are typing, and never moves the messages you are reading.
- **AC-13** _(new)_: If the server refuses the conversation, the card says so
  and the message box still works. If the first load fails for another reason,
  the card offers Try again. If a later check fails for another reason, the
  messages stay and the checks go on. None of these blocks the rest of the
  ticket.
- **AC-14** _(new)_: A Resolved ticket still shows its conversation, without a
  message box and without the 30 second check. When someone else resolves the
  ticket while you have it open, the page follows at the next check.
- **AC-15** _(new)_: Resolving a ticket at L3 is allowed, and the form first
  warns that the platform team may still be working on it. If the ticket went to
  L3 after the form opened, the first click sends nothing: the form stays open,
  keeps your note and shows the warning. The next click sends.
- **AC-16**: Before every save the ticket is read again. If it has already moved
  on, nothing is sent and the newest ticket shows. If a colleague was assigned
  since the form opened, you are asked first. A lost answer is never sent again.

Out of scope: priority, account type, a Reopened label and the 48 hour amber
flag (the SLA replaces it), L1 self service tickets, attachments, playing voice
messages, and the messages section itself (spec 0015).

## Decision

**Chosen option**: Option 2: Keep the Figma and API model, and add the
conversation

Keep levels and deadlines as the Figma and the API have them, and close the gaps
that stop an agent from finishing a ticket.

**Exact wording** (new or changed text):

| Where                         | Text                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Card title                    | "Conversation". It said "Message requester"                                                                              |
| No messages yet               | "No messages yet"                                                                                                        |
| Older messages                | "Show older messages"                                                                                                    |
| A voice message               | "Voice message. You cannot play it here."                                                                                |
| A message with no sender name | "Unknown sender"                                                                                                         |
| Your own message              | "You"                                                                                                                    |
| Server refuses, may write     | "Your role cannot view this conversation. You can still send a message."                                                 |
| Server refuses, otherwise     | "Your role cannot view this conversation."                                                                               |
| Loading failed                | "We could not load this conversation." with the button "Try again"                                                       |
| Resolve form, ticket at L3    | "The platform team may still be working on this ticket. Resolving it here may not stop their work."                      |
| Search box                    | "Search tickets"                                                                                                         |
| Agent filter                  | "All agents", "Unknown agent" for one who is not in the list, and "We could not load the agents." when they fail to load |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing new. The server owns every record. The
types come from the contract (`features/support/types.ts`).

| Record                | Key fields                                                                                                                                            | May be empty                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `SupportTicketRow`    | `id`, `reference`, `status`, `createdAt`, `subject`, `issueType`, `raisedBy…`, `level`, `agentId`, `agentName`, `slaDueAt`, `slaStatus`, `resolvedAt` | all but the first four                                              |
| `SupportTicketDetail` | `ticket`, `history`, `description`, `conversationId`, `resolution`, `startedAt`, `escalatedAt`, `escalationReason`, `escalationSummary`               | all but `history` (the contract does not mark `ticket` as required) |
| `Chat`                | `messages` (newest first), `hasMore`, `conversation`                                                                                                  | `conversation`                                                      |
| `ChatMessage`         | `id`, `mine`, `read`, `type` (TEXT or VOICE), `senderName`, `body`, `attachmentName`, `sentAt`                                                        | the last four                                                       |

A ticket has at most one conversation, and a conversation has many messages. A
ticket has at most one agent.

**State transitions**: OPEN → IN_PROGRESS (Start Progress; a reply may do it
too, which is the server's choice). OPEN or IN_PROGRESS → ESCALATED (Escalate to
L3). IN_PROGRESS or ESCALATED → RESOLVED (Resolve Ticket, or the platform team
resolving it in spec 0027). RESOLVED is final.

**API surface** (all under `/api/v1/admin`, bearer token, tenant portal):

| Endpoint                                | Method | Input                                                  | Output                | Permission                  | Key errors         |
| --------------------------------------- | ------ | ------------------------------------------------------ | --------------------- | --------------------------- | ------------------ |
| `/tenant/support/tickets`               | GET    | `status`, `level`, `search`, `agentId`, `page`, `size` | page of tickets       | `SUPPORT.read`              | 401, 403           |
| `/tenant/support/tickets/summary`       | GET    | none                                                   | `SupportSummary`      | `SUPPORT.read`              | 401, 403           |
| `/tenant/support/tickets/{id}`          | GET    | none                                                   | `SupportTicketDetail` | `SUPPORT.read`              | 401, 403, 404      |
| `/tenant/support/tickets/{id}/start`    | POST   | none                                                   | `SupportTicketDetail` | `SUPPORT.write`             | 403, 404, 409      |
| `/tenant/support/tickets/{id}/assign`   | POST   | `agentId` (required), `note`                           | `SupportTicketDetail` | `SUPPORT.write`             | 403, 404, 409, 422 |
| `/tenant/support/tickets/{id}/escalate` | POST   | `reason`, `summary` (both required)                    | `SupportTicketDetail` | `SUPPORT.write`             | 403, 404, 409, 422 |
| `/tenant/support/tickets/{id}/resolve`  | POST   | `body` (required)                                      | `SupportTicketDetail` | `SUPPORT.write`             | 403, 404, 409, 422 |
| `/tenant/support/tickets/{id}/message`  | POST   | `body` (required)                                      | `Chat`                | `SUPPORT.write`             | 403, 404, 409, 422 |
| `/tenant/messages/{id}`                 | GET    | `before` (date time), `size`                           | `Chat`                | not stated, see Follow-up   | 401, 403, 404      |
| `/tenant/options/admins`                | GET    | none                                                   | active admins         | any tenant admin (as built) | 401, 403           |

The contract lists only the 200 answers. Every error status, and who may read
which endpoint, is assumed.

**Reading the conversation**:

- The page keeps the messages it has loaded, joined by `id` and turned round for
  display. One that arrives twice shows once.
- Each check reads only the newest 20 and adds what is new. If none of them is
  loaded yet, it reads further back until the two meet, so there is never a gap.
- "Show older messages" asks for `before` = the `sentAt` of the oldest message
  so far, while `hasMore` is true. If that message has no `sentAt`, no older
  ones are offered.
- Opening it marks it as read. That is accepted: anyone who opens a ticket has
  read it.
- The check stops on a hidden tab and on a Resolved ticket. A 403 replaces the
  messages with the refused text and stops every later read of the conversation,
  on return to the tab too. The ticket is still checked.
- Its key starts with `["messages", conversationId]`, apart from the ticket's
  `["support"]`. After every message, whether it was sent or its answer was
  lost, both are read again. This is what stops an agent from sending the same
  message twice.
- With no `conversationId`, nothing is read and the card says "No messages yet".
  The ticket is read again after the first message, which brings the id.
- The `Chat` in the answer to a message is not used, because its page size is
  not stated.
- A 403 counts as refused. Anything else, 404 included, counts as failed.

**Value sourcing**:

| Action          | Value                               | Source                                                                                                                                                  |
| --------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the list   | Open & In progress (L2)             | `openL2`, with `unassignedL2` in the hint, from `GET /tenant/support/tickets/summary`                                                                   |
| Open the list   | SLA breached / At risk              | `slaBreached` plus `slaAtRisk`, with both in the hint                                                                                                   |
| Open the list   | Escalated to platform (L3)          | `escalatedL3`, with `resolvedByPlatform` in the hint                                                                                                    |
| Open the list   | Resolved                            | `resolved`. All four figures cover every ticket, whatever the filters                                                                                   |
| Open the list   | Rows, pages and order               | `GET /tenant/support/tickets`, in the server's order                                                                                                    |
| Filter          | The agents offered                  | `GET /tenant/options/admins`, by name, sent as `agentId`                                                                                                |
| Search          | What it matches                     | The server decides. The box says only "Search tickets"                                                                                                  |
| List and ticket | How long until or past the deadline | `slaDueAt` against the browser's clock. The state itself is `slaStatus`                                                                                 |
| Ticket          | Issue type, role, reason            | The API's text. A code in capitals becomes readable words, anything else shows as sent                                                                  |
| Ticket          | Who resolved it                     | `history` (the audit log). No field names them                                                                                                          |
| Conversation    | Which one to open                   | `conversationId` in the ticket                                                                                                                          |
| Conversation    | Which side a message is on          | The requester's when `senderId` is the ticket's `raisedById`. Otherwise yours when it has a `senderId` or `mine` is true. With neither, the requester's |
| Conversation    | The name on a message               | "You" when `mine` is true, else `senderName`. ASSUMED: `mine` means the signed in admin, not the whole organisation                                     |
| Conversation    | Time of a message                   | `sentAt`, shown with `formatDateTime`, or "Not recorded" when empty                                                                                     |
| Message         | New status of the ticket            | The ticket, read again after sending                                                                                                                    |
| Start           | Who takes it                        | The server, from the signed in admin                                                                                                                    |
| Assign          | Who held it before                  | `agentId` when the form opened, compared with the fresh read                                                                                            |
| Resolve         | Whether to warn                     | `level` is L3 when the form opens, checked again in the fresh read                                                                                      |

**Key invariants**:

- The app never claims an outcome the API did not return.
- A save is sent once at most, always after a fresh read.
- Nobody resolves a ticket at L3 without seeing the warning.
- A problem with the conversation never hides the ticket or its actions.
- What you are typing survives every refresh, and every save that did not go
  through.

**Security model**: tenant portal only. The server limits every ticket and
conversation to the caller's organisation, and checks the permission again.
Messages and descriptions can hold health and personal data, so they stay in
memory only: never in browser storage, a URL, a log or a toast. Message text is
shown as plain text, never as HTML. The audit log is written by the backend.

**Accessibility**: the messages are a labelled list in a region you can reach
and scroll with the keyboard. A new message from the requester is announced
politely. After "Show older messages", focus stays on that button, or moves to
the region when the button goes.

**Configuration required**: none new. `NEXT_PUBLIC_API_REAL` already takes the
`support` and `pickers` groups, and gains a `messages` group for
`/tenant/messages`. In mock mode, reading a conversation needs `SUPPORT.read` or
`COMMUNICATION.read`, marked `// ASSUMED:`. Tests force the refusal with their
own handler.

**Critical test scenarios**:

- Open a ticket with replies, send a message: both sides show in order, and the
  box empties, verifies **AC-9**, **AC-11**
- More than 20 messages: older ones load above without a repeat or a gap,
  verifies **AC-11**
- A reply arrives while you type: it appears within 30 seconds and your text
  stays, verifies **AC-12**
- The server refuses the conversation: the card explains, sending still works,
  and the check stops, verifies **AC-13**
- The conversation fails to load: Try again loads it, and the ticket's actions
  work meanwhile, verifies **AC-13**
- A ticket with no conversation gets its first message: the conversation
  appears, verifies **AC-9**, **AC-11**
- A resolved ticket: messages show, with no box and no check, verifies **AC-8**,
  **AC-14**
- The ticket is escalated while the Resolve form is open: the first click sends
  nothing and keeps the note, the warning shows, and the second click sends
  once, verifies **AC-15**, **AC-16**
- A check fails with messages on screen: they stay, and the next check adds the
  new ones, verifies **AC-13**
- More than 20 messages arrive while the tab is hidden: all of them show on
  return, with no gap, verifies **AC-12**
- A colleague replied: their name shows on your side, and it is not announced as
  the requester, verifies **AC-11**
- The platform team resolves the ticket while it is open: the message box and
  the actions go at the next check, verifies **AC-14**
- A link filters by an agent who left: "Unknown agent" shows and can be cleared,
  verifies **AC-3**
- Search, agent, level and tab together survive a reload, verifies **AC-3**
- Read only admin: no actions and no message box, and the messages still show,
  verifies **AC-5**
- A message whose answer is lost but that did arrive: it is not sent again, the
  text stays, and the message shows in the conversation, verifies **AC-12**,
  **AC-16**

## Build plan

Tracer Bullet: one real conversation from the API to the page first, then the
rest one strand at a time. Steps marked _(built)_ are done.

1. _(built)_ Connect the list, figures, ticket and every action to the API, with
   safe saves, satisfies **AC-1**, **AC-4** to **AC-8**, **AC-10**, **AC-16**
2. _(built)_ Add the `messages` group, its typed read in
   `features/communication/api/` (so spec 0015 can reuse it) and mock handlers
   with one conversation, then show its newest messages in the Conversation
   card, satisfies **AC-4**, **AC-11**
3. _(built)_ Show a sent message in the conversation, and cover a ticket with no
   conversation yet, satisfies **AC-9**
4. _(built)_ Add older messages and voice labels, satisfies **AC-11**
5. _(built)_ Add the 30 second check of the ticket and the conversation, keeping
   every loaded message, the typed text and the scroll position, satisfies
   **AC-12**, **AC-14**
6. _(built)_ Add the refused and failed states, and the Resolved ticket,
   satisfies **AC-13**, **AC-14**
7. _(built)_ Add the warning to the Resolve form and its check in the fresh
   read, satisfies **AC-15**
8. _(built)_ Add search and the agent filter to the list, satisfies **AC-2**,
   **AC-3**
9. Try every read and every action on the live API with a real tenant login, on
   a test organisation, satisfies **AC-1** to **AC-16**

## Consequences

**Positive**:

- An agent can finish a ticket without leaving the page.
- Most of the work is already built, and nothing left needs a backend change
  before it can start.

**Negative / tradeoffs**:

- Support waits for the conversation and the live pass before release.
- The Figma does not draw the conversation, search or agent filter, so they
  follow `docs/design.md`.
- Each open ticket sends two requests every 30 seconds.
- A manager who only glances at a ticket marks its messages as read.
- The queue's order is whatever the server sends.

**Neutral**:

- Scope feature 32 changes to match this model.
- The `messages` group is a first step towards connecting spec 0015.

## Follow-up

Questions for the backend team. None stops the build, and the first two matter
most for release:

- [ ] Can an admin with `SUPPORT.read` and no Communication access open
      `GET /tenant/messages/{id}` for a ticket? If not, please allow it
- [ ] What happens to the L3 ticket when the organisation resolves an escalated
      one?
- [ ] In a chat message, does `mine` mean the signed in admin, or anyone on the
      organisation's side?
- [ ] Which order does the ticket list use? Nearest deadline first would help
      agents most
- [ ] Does a reply move an Open ticket to In progress?
- [ ] What are the real limits for notes, summaries and messages?
- [ ] Which error statuses and codes do these endpoints return?
- [ ] When does a ticket become at risk?

For this repo:

- [x] `verify.md` still describes the old stub screens. Rewrite it from these
      criteria
