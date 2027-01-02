# 0027. Escalated support tickets for the platform team

**Date**: 2027-01-02 **Status**: In Progress

## Summary

When an organisation cannot solve a support ticket, it passes the ticket to the
platform team. That team works on these tickets (level L3) at `/escalations`.
The pages are built and connected to the API. This spec confirms that build and
adds a search box. It is released together with the organisation's side (spec
0016), once both are tried on the live API.

## Requirements

**User stories**:

- As a platform engineer, I want to see every escalated ticket and its deadline,
  so that I work on the most urgent one.
- As a platform engineer, I want to resolve a ticket once, so that the
  organisation and the requester both get the answer.
- As a platform admin who may only read, I want to follow the queue without
  controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: A platform admin with `SUPPORT_ESCALATION.read` sees Support in the
  sidebar and can open `/escalations` and a ticket. Nobody on the tenant portal
  can.
- **AC-2** _(changed)_: The page shows four figures (Total L3 tickets, SLA
  breached, At Risk, Resolved), then the tickets, ten to a page. The status
  tabs, the engineer filter and a search box combine, keep their state in the
  URL, and go back to the first page when changed. When they match nothing, the
  page offers to clear them. A link that filters by an engineer who is not in
  the list keeps the filter, shows "Unknown engineer", and can be cleared.
- **AC-3**: The SLA column says how far past or before its deadline a ticket is,
  and a breach is in danger text. A finished ticket reads Met or Missed.
- **AC-4**: A row opens the ticket, with its organisation, details, summary and
  audit log. A resolved one also shows the note and the time.
- **AC-5**: An Open ticket offers Assign Agent and Start Progress. One In
  progress offers Reassign Agent and Resolve Ticket. A Resolved one offers
  nothing. Anyone with `SUPPORT_ESCALATION.write` may act, whoever holds the
  ticket.
- **AC-6**: Each action updates the ticket, shows the audit log the API returns
  and confirms with a toast. Start Progress gives you a ticket nobody holds.
  Assigning does not start it, takes a note of up to 500 characters, and needs a
  different engineer than the current one.
- **AC-7**: Without `SUPPORT_ESCALATION.write`, no action shows.
- **AC-8**: With no tickets, the Figma empty state shows and the figures show
  what the API sends.
- **AC-9**: An unknown ticket shows the not found page.
- **AC-10**: Resolve needs a note of 10 to 1,000 characters. The form says that
  it also resolves the organisation's ticket and that the note goes to the
  person who raised it. This is final.
- **AC-11**: The engineers offered are the active platform admins. When your
  role may not list them, only you are offered and a hint says why.
- **AC-12**: Before every save the ticket is read again. If it has already moved
  on, including when the organisation resolved it, nothing is sent and the
  newest ticket shows. If a colleague was assigned since the form opened, you
  are asked first. A lost answer is never sent again.

Out of scope: the conversation with the requester (the contract gives the
platform team no way to read or send one), sending a ticket back to the
organisation, and reopening.

## Decision

**Chosen option**: Option 2: A separate platform queue, with search added

Keep the platform's queue as its own feature on its own portal, as the Figma and
the API have it, and share the saving rules with spec 0016.

**Exact wording** (new text): the search box says "Search tickets", and the
filter says "Unknown engineer" for one who is not in the list.

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing new. The server owns every record
(`features/escalations/types.ts`).

| Record                        | Key fields                                                                                                                                                 | May be empty                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `PlatformSupportTicketRow`    | `id`, `reference`, `status`, `tenantSlug`, `tenantName`, `subject`, `escalationType`, `engineerId`, `engineerName`, `slaDueAt`, `slaStatus`, `escalatedAt` | all but the first three                                             |
| `PlatformSupportTicketDetail` | `ticket`, `history`, `description`, `summary`, `escalatedByName`, `startedAt`, `resolvedAt`, `resolution`                                                  | all but `history` (the contract does not mark `ticket` as required) |

One organisation has many escalated tickets. A ticket has at most one engineer.

**State transitions**: OPEN → IN_PROGRESS (Start Progress) → RESOLVED (Resolve
Ticket). Resolving also moves the organisation's ticket to RESOLVED. RESOLVED is
final. What an organisation's own resolve does here is not known (see
Follow-up).

**API surface** (all under `/api/v1/admin`, bearer token, platform portal):

| Endpoint                            | Method | Input                                            | Output                        | Permission                        | Key errors         |
| ----------------------------------- | ------ | ------------------------------------------------ | ----------------------------- | --------------------------------- | ------------------ |
| `/sys/support/tickets`              | GET    | `status`, `search`, `engineerId`, `page`, `size` | page of tickets               | `SUPPORT_ESCALATION.read`         | 401, 403           |
| `/sys/support/tickets/summary`      | GET    | none                                             | `PlatformSupportCards`        | `SUPPORT_ESCALATION.read`         | 401, 403           |
| `/sys/support/tickets/{id}`         | GET    | none                                             | `PlatformSupportTicketDetail` | `SUPPORT_ESCALATION.read`         | 401, 403, 404      |
| `/sys/support/tickets/{id}/start`   | POST   | none                                             | `PlatformSupportTicketDetail` | `SUPPORT_ESCALATION.write`        | 403, 404, 409      |
| `/sys/support/tickets/{id}/assign`  | POST   | `engineerId` (required), `note`                  | `PlatformSupportTicketDetail` | `SUPPORT_ESCALATION.write`        | 403, 404, 409, 422 |
| `/sys/support/tickets/{id}/resolve` | POST   | `note` (required)                                | `PlatformSupportTicketDetail` | `SUPPORT_ESCALATION.write`        | 403, 404, 409, 422 |
| `/sys/admins/directory`             | GET    | `status=ACTIVE`, `page`, `size`                  | page of admins                | `ACCESS_MANAGEMENT.read`, assumed | 401, 403           |

The contract lists only the 200 answers, so every error status is assumed.

**Value sourcing**:

| Action          | Value                               | Source                                                                                                                                             |
| --------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the list   | Total L3 tickets                    | `unresolved` from `GET /sys/support/tickets/summary`. It counts open and in progress only, and the hint says "Open & In Progress", as in the Figma |
| Open the list   | SLA breached, At Risk, Resolved     | `slaBreached`, `atRisk` (due within 4 hours, as the contract says) and `resolved`                                                                  |
| Open the list   | Rows, pages and order               | `GET /sys/support/tickets`, in the server's order                                                                                                  |
| Search          | What it matches                     | The server decides                                                                                                                                 |
| Filter, Assign  | The engineers offered               | Every page of active admins in `GET /sys/admins/directory`, or the signed in admin if it fails                                                     |
| List and ticket | How long until or past the deadline | `slaDueAt` against the browser's clock. The state itself is `slaStatus`                                                                            |
| Ticket          | The organisation                    | `tenantName`, with `tenantSlug`                                                                                                                    |
| Ticket          | Who resolved it                     | `history` (the audit log). No field names them                                                                                                     |
| Start           | Who takes it                        | The server, from the signed in admin. ASSUMED: the contract says so only for the tenant side                                                       |
| Assign          | Who held it before                  | `engineerId` when the form opened, compared with the fresh read                                                                                    |

**Key invariants**:

- A save is sent once at most, always after a fresh read.
- Nobody resolves without being told that the organisation's ticket closes too.
- The platform team never sees a control that reaches the requester's chat
  directly.

**Security model**: platform portal only. `SUPPORT_ESCALATION.read` opens the
pages and `SUPPORT_ESCALATION.write` shows the actions. A custom platform role
with those permissions gets in too. The server checks both again. Descriptions
and summaries come from many organisations and can hold health and personal
data, so they stay in memory only, never in browser storage, a URL, a log or a
toast. The audit log is written by the backend.

**Configuration required**: none new. `NEXT_PUBLIC_API_REAL` already takes the
`support` and `admins` groups.

**Critical test scenarios**:

- Assign, start and resolve a ticket: each shows at once, and the audit log
  grows, verifies **AC-5**, **AC-6**, **AC-10**
- Search, tab and engineer together survive a reload, verifies **AC-2**
- The organisation resolves the ticket while the Resolve form is open: nothing
  is sent, verifies **AC-12**
- A colleague takes the ticket while the Assign form is open: you are asked
  first, verifies **AC-12**
- A role without access to the admin directory: only yourself is offered, with
  the hint, verifies **AC-11**
- Read only admin: no actions, verifies **AC-7**
- A tenant admin opens `/escalations`: access is denied, verifies **AC-1**

## Build plan

Tracer Bullet: the thread through every layer is in place, so what is left is
one strand and the live pass.

1. _(built)_ Connect the list, figures, ticket and every action to the API, with
   safe saves, satisfies **AC-1**, **AC-3** to **AC-12**
2. _(built)_ Add the search box and the "Unknown engineer" option to the list,
   satisfies **AC-2**
3. Try every read and every action on the live API with a real Super Admin
   login, on a ticket from a test organisation, satisfies **AC-1** to **AC-12**

## Consequences

**Positive**:

- One resolve closes both tickets and answers the requester.
- Both portals share the same saving rules, so they behave alike.

**Negative / tradeoffs**:

- An engineer cannot ask the requester a question. They have to go through the
  organisation, outside this page.
- Without the admin directory, a role can assign a ticket only to itself.
- The queue's order is whatever the server sends.

**Neutral**:

- The search box is not in the Figma, and follows `docs/design.md`.

## Follow-up

Questions for the backend team. None stops the build:

- [ ] What happens to this ticket when the organisation resolves its own? (also
      in spec 0016)
- [ ] Please add a list of engineers that needs only `SUPPORT_ESCALATION.read`,
      like `GET /tenant/options/admins`
- [ ] Does Start Progress take a ticket nobody holds, as on the tenant side?
- [ ] Which order does the list use? Nearest deadline first would help most
- [ ] What are the real note limits, and which error statuses and codes come
      back?
