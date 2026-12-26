# Verify: Support tickets · spec 0016 · updated 2026-12-26

_Steps derived from spec 0016 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in as
`admin@careconnect.test` unless a step says otherwise. Every action is a stub,
so a page reload puts the tickets back.

## UI / manual

- [ ] Sign in as `admin@careconnect.test` → the header shows a headset button;
      click it → `/support` opens, the button is tinted, and the header reads
      "Support" with the headset icon → AC-1
- [ ] Sign in as `support@careconnect.test` → the headset shows and opens
      `/support` → AC-1
- [ ] Sign in as `finance@careconnect.test` → no headset button; open `/support`
      directly → you are sent away (access denied) → AC-1
- [ ] On `/support` → title "Support Ticket Management", four cards reading 2 (1
      unassigned awaiting agent claim), 2 (1 breached • 1 due within 30m), 1 (1
      platform resolved) and 68% (17 of 25 deflected via Help Docs) → AC-2
- [ ] The table shows Ticket ID, Issue Type, Raised By, Escalation Level,
      Assigned Agents, Status and SLA Deadline; TCK-1044's SLA "Breached by 1h
      20m" is red; ten rows and "Page 1 of 2"; Next shows the last two rows →
      AC-2
- [ ] Pick the Escalated tab → only TCK-1041 shows; reload → the tab stays (URL
      state) → AC-3
- [ ] Pick "L1: Self-service" in the level select on All Tickets → only L1
      tickets; pick Open with L1 → the "no results" state offers Clear filters →
      AC-3
- [ ] Click TCK-1044 → breadcrumb (book icon, Support tickets, Ticket detail),
      "TCK-1044" with an Open badge, the subject, Ticket details (Raised by
      Daniel Obi (Carer), App access & PIN, L2: Operations, Breached by 1h 20m,
      17 Dec 2026, 13:18, Unassigned), the issue description, Message requester
      and a four entry Audit Log → AC-4
- [ ] On TCK-1044 (Open) the actions are Escalate to L3, Assign Agent, Start
      Progress; on TCK-1043 (In progress) they are Escalate to L3, Reassign
      Agent, Resolve Ticket; on TCK-1042 (Resolved) there are none, no message
      box, and a Resolution card → AC-5
- [ ] Sign in as `readonly@careconnect.test` → ticket pages open, but no action
      buttons and no message box show → AC-5
- [ ] TCK-1044 → Start Progress → badge In progress, agent Chidinma Eze, a
      "Progress started" audit entry and a toast → AC-5
- [ ] TCK-1044 → Assign Agent → Assign Ticket with no agent → "Choose a support
      agent"; pick Kemi Balogun → the dialog closes, the agent shows, an
      "Assigned to Kemi Balogun" audit entry and a toast → AC-6
- [ ] TCK-1043 → Reassign Agent → the dialog title is "Reassign Ticket" with
      Chidinma Eze already chosen → AC-6
- [ ] TCK-1043 → Escalate to L3 → Escalate Ticket empty → "Choose a reason for
      escalation" and "Enter a summary for the platform team"; a 5 character
      summary → "Enter at least 10 characters" → AC-7
- [ ] Pick Confirmed bug and a valid summary → Escalated badge, L3: Platform,
      SLA "Paused (Awaiting L3)", an audit entry and a toast; Escalate to L3 is
      now blocked and says "Already escalated to L3" on hover and focus → AC-7
- [ ] TCK-1041 → Resolve Ticket → the box reads "TCK-1041 · <subject>"; note
      "Fixed." → "Enter at least 10 characters"; a valid note → Resolved badge,
      SLA "Fix ready, close ticket", the Resolution card with the note, and no
      actions → AC-8
- [ ] TCK-1044 → Send Message empty → "Enter a message"; type a message and send
      → the box clears, a "Message sent to requester" audit entry, a toast, and
      the ticket moves to In progress → AC-9
- [ ] Open `/support/TCK-9999` → "Page not found" → AC-10
- [ ] Every dialog: Escape and Cancel close it and clear the form; while saving
      Cancel is disabled and Escape does nothing → AC-6, AC-7, AC-8

## Commands

- [ ] `npx tsc --noEmit -p .` → no errors → all
- [ ] `yarn lint` → no errors → all
- [ ] `npx vitest run --exclude '.claude/**' features/shell features/permissions`
      → the SupportButton tests and "opens every support page to Support read"
      pass → AC-1

## Acceptance-criteria coverage

- AC-1 header link and access: steps 1 to 3, the vitest command · AC-2 list
  frame: steps 4 and 5 · AC-3 tabs and level filter: steps 6 and 7 · AC-4 detail
  frame: step 8 · AC-5 actions by status and permission: steps 9 to 11 · AC-6
  assign and reassign: steps 12, 13 and 19 · AC-7 escalate: steps 14, 15 and 19
  · AC-8 resolve: steps 16 and 19 · AC-9 message: step 17 · AC-10 not found:
  step 18
