# 0027 · Escalated support tickets UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How the platform team works on the tickets that organisations escalate to it.
Scope feature 32 describes only the Support Agent's own queue, which spec 0016
built for the tenant portal at `/support`. The Figma section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:121440`) draws a second, separate queue
for Super Admins. The API snapshot describes the same thing as "26. Platform
Support" (`/sys/support`). No spec settles the rules below.

## Assumption built on

- This is its own feature, apart from the tenant's Support. It lives at
  `/escalations` and `/escalations/[ticketId]`, on the platform portal only,
  which is where Super Admins sign in. It needs `SUPPORT_ESCALATION.read`, and
  every action needs `SUPPORT_ESCALATION.write`. A custom platform role given
  those permissions would get in too, as on `/plans` and `/billing`.
- The sidebar entry reads "Support", as in the Figma. The permission module
  keeps its contract name, Support & Escalation.
- UI only. Data comes from `features/escalations/stubs/`, marked `// STUB:`, in
  the shape of the `/sys/support` schemas. Changes last until the page reloads.
- Statuses are Open, In progress and Resolved. Every ticket is already at L3, so
  the "Escalate to L3" button on the Figma's resolved frame is taken as a slip,
  and a resolved ticket has no actions.
- The figures: Total L3 tickets counts open and in progress. SLA breached counts
  only breached tickets. At Risk means due within 4 hours.
- The Figma does not draw the Filters popover. It holds Assigned engineer, the
  only filter the contract takes besides the status and a search.
- Start Progress on a ticket nobody holds assigns it to you. Assigning a ticket
  does not start it.
- Reassigning needs a different agent. The note is optional, up to 500
  characters, and shows in the audit log.
- Resolving needs a note of 10 to 1,000 characters, as in spec 0016. The
  contract sets no limits. The SLA then reads Met or Missed.
- Not drawn in the Figma: a Resolution card on a resolved ticket, showing the
  note and the time.
- Taken as slips in the Figma: "L1 self service" as an engineer, one breached
  row in black text, the figure 2 over "1 breached • 1 due within 30m", and one
  ticket shown with two tenants and two subjects.
- Sizes and spacing follow the Figma. Colours, badge tones and date format
  follow `docs/design.md`. Agents show initials, because the contract has no
  photo.

## Code area

- `features/escalations/**`, `app/(admin)/escalations/**`
- `features/shell/nav.ts` (the sidebar label)
- Shares two form hooks with `features/support/hooks/`.

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `SUPPORT_ESCALATION.read` can open the queue and a
  ticket. Nobody on the tenant portal can.
- AC-2: The page shows the four figures, then the tickets, ten to a page, with
  the status tabs and the engineer filter kept in the URL.
- AC-3: The SLA column says how far past or before its deadline a ticket is, and
  a breach is in danger text.
- AC-4: A row opens the ticket, with its details, summary and audit log.
- AC-5: An open ticket offers Assign Agent and Start Progress. A ticket in
  progress offers Reassign Agent and Resolve Ticket. A resolved one offers
  nothing.
- AC-6: Each action updates the ticket, adds an audit log entry and confirms
  with a toast.
- AC-7: Without `SUPPORT_ESCALATION.write`, no action shows.
- AC-8: With no tickets, the Figma empty state shows and the figures read 0.
- AC-9: An unknown ticket shows the not found page.
- Telling the organisation or the requester about a change is not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect escalated support tickets` to deliberate and ratify it. Until then
it stays flagged as an owed decision; it does not block marking the feature
`done`.
