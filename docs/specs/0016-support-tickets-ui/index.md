# 0016 · Support tickets UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

Which ticket model the Support section follows, and how each of its screens
behaves. Scope feature 32 describes a Support Agent queue sorted oldest first,
with status, account type, priority and agent filters, an amber flag after 48
hours without a response, priority and assignee controls, a reply that moves the
ticket to In Progress, closing notes of at least 10 characters and a Reopened
label. The Figma Support section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:53295`)
designs a different model instead: L1 self service, L2 operations and L3
platform escalation levels, an SLA deadline per ticket, an audit log, and
Assign, Reassign, Escalate to L3 and Resolve actions, with no priority, account
type or Reopened label. No spec settles which model is right, where Support sits
in the navigation, who may act on a ticket, or the rules behind each action. The
support endpoints do not exist yet.

## Assumption built on

- The Figma Support section is the model. Two pages: Support Ticket Management
  (`/support`) and Ticket detail (`/support/<ref>`).
- Support has no sidebar entry (the Figma sidebar has none). It opens from the
  header's headset button, which becomes a link to `/support`, shows its active
  tint while you are in Support, and is hidden from admins who cannot open the
  page. The header location reads "Support" with the headset icon there, as in
  the Figma.
- Every `/support` page needs `SUPPORT.read` (the tenant `SUPPORT` module in the
  backend contract). Every ticket action (Start Progress, Assign or Reassign
  Agent, Escalate to L3, Resolve Ticket, Send Message) needs `SUPPORT.write` and
  is hidden without it, never disabled. The Support Agent stub role gains
  `SUPPORT` read and write so it can reach the page.
- Support tickets no longer sit under Communication: the Communication build
  (spec 0015) removes the old `/tickets` placeholder, and Support lives at
  `/support` only.
- UI only. Every ticket, agent and figure comes from a typed stub module in
  `features/support/stubs/` with each value marked `// STUB:`. Actions wait
  briefly, change the ticket in local state, add an audit log entry and confirm
  with a `notify` toast; nothing is persisted.
- Statuses: Open, In progress, Escalated, Resolved. Tones follow
  `docs/design.md`, not the Figma colours (as in specs 0010 to 0013): Open
  neutral, In progress info, Escalated warning (it waits on another team),
  Resolved success.
- Escalation levels are categories, not statuses, so they copy the Figma tints
  through tokens as borderless pills: L1 Self-service info tint, L2 Operations
  brand tint, L3 Platform success tint.
- The list: four metric cards, the All Tickets, Open, In progress, Escalated and
  Resolved tabs, an "All Escalation Level" select, the table, its empty state
  ("No support ticket yet") and pagination. Newest first, as in the Figma (the
  scope asks for oldest first; reconcile it). Ten rows a page. A row opens the
  ticket.
- Metric cards, all derived from the stub tickets except the last:
    - Open & In progress (L2): L2 tickets that are Open or In progress; the hint
      counts those with no agent ("N unassigned awaiting agent claim").
    - SLA breached / At risk: tickets breached plus those due within 30 minutes;
      the hint splits them ("N breached • N due within 30m").
    - Escalated to platform (L3): L3 tickets still escalated; the hint counts L3
      tickets resolved ("N platform resolved").
    - L1 self-service deflection: a ratio from the Help Docs stub ("17 of 25
      deflected via Help Docs"), shown as a percentage.
- The SLA column and the "SLA status" field come from the ticket's SLA state in
  the stub: breached (by a duration, in danger text), due (in a duration), met
  (within a duration), paused (awaiting L3), fix ready, or deflected at L1.
  ASSUMED: the backend computes the SLA state and its window.
- Ticket actions, by status (all `ASSUMED:`):
    - Open: Escalate to L3, Assign Agent, Start Progress. Start Progress moves
      the ticket to In progress and, when no agent is assigned, assigns the
      signed in agent (STUB: a fixed agent until auth carries it).
    - In progress and Escalated: Escalate to L3, Reassign Agent, Resolve Ticket.
      On a ticket already at L3, Escalate to L3 stays visible (as in the Figma)
      but is blocked with the reason "Already escalated to L3".
    - Resolved: no actions and no message box; a Resolution card shows the note.
- Assign Ticket and Reassign Ticket share one dialog: an agent is required, the
  note is optional (at most 500 characters). Reassign opens with the current
  agent chosen. Assigning does not change the status.
- Escalate to L3: a reason (Confirmed bug or Approved enhancement) and a summary
  for the platform team (10 to 1,000 characters) are required. It moves the
  ticket to Escalated, level L3, and pauses the SLA (awaiting L3).
- Resolve Ticket: a resolution note of 10 to 1,000 characters is required (the
  10 character floor comes from scope feature 32). It moves the ticket to
  Resolved.
- Message requester: a message (at most 2,000 characters) is required. Sending
  it adds an audit entry and, on an Open ticket, moves it to In progress (from
  scope feature 32).
- The Figma greys out Assign Ticket, Send Message and the empty modal buttons.
  They stay enabled and validation explains what is missing, per
  `docs/design.md`.
- Layout, spacing and copy follow the Figma frames; type sizes, control sizes,
  colours and dates follow `docs/design.md`. Timestamps use `formatDateTime`
  (`15 Dec 2026, 15:14`), not the Figma `2026-12-15 03:14 PM` or
  `17 Dec, 1:18 PM`. Durations use `formatDuration` (`1h 20m`).
- The Resolve dialog's summary box reads "<ref> · <subject>".

## Code area

- `app/(admin)/support/**`
- `features/support/**`
- `features/shell/components/HeaderTools.tsx` (the Support link)
- `features/shell/components/AppHeader.tsx` (the header location in Support)
- `features/shell/nav.ts` (the header only Support section)
- `features/permissions/routes.ts` (the `/support` entry)
- `mocks/fixtures/stubMe.ts` (the Support Agent's `SUPPORT` access)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- AC-1: The header's headset button links to `/support`, is tinted while you are
  in Support, and is hidden from admins without `SUPPORT.read`; `/support` pages
  need `SUPPORT.read`.
- AC-2: Support Ticket Management renders its Figma frames: header, the four
  metric cards, the five tabs, the escalation level select, the table with every
  Figma column, the empty state ("No support ticket yet") and pagination.
- AC-3: The tabs and the escalation level select filter the table and keep their
  state in the URL.
- AC-4: A row opens Ticket detail with the breadcrumb, status badge, subject,
  Ticket details, Audit Log and Message requester, as in the Figma frames.
- AC-5: The detail actions match the status (Open; In progress and Escalated;
  Resolved) and are hidden without `SUPPORT.write`.
- AC-6: Assign and Reassign validate the agent, update the assigned agent, add
  an audit entry and confirm with a toast.
- AC-7: Escalate to L3 validates the reason and summary, then moves the ticket
  to Escalated at L3 with a paused SLA; Escalate to L3 is blocked on an L3
  ticket.
- AC-8: Resolve validates a 10 to 1,000 character note, then moves the ticket to
  Resolved and shows the resolution.
- AC-9: Send Message validates the message, adds an audit entry, and moves an
  Open ticket to In progress.
- AC-10: An unknown ticket reference shows the not found page.
- Scope feature 32's priority, account type, 48 hour amber flag and Reopened
  label are not covered by this. Reconcile them with this model.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect support tickets` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
