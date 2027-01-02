# Verify: Support tickets · spec 0016 · updated 2027-01-02

_Steps derived from spec 0016 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in as
`admin@careconnect.test` unless a step says otherwise. A page reload puts the
mock tickets back. Steps marked **Live** need the real API and a test
organisation.

## UI / manual

- [ ] Sign in → the header shows a headset button; click it → `/support` opens
      and the button is tinted → AC-1
- [ ] Sign in as `finance@careconnect.test` → no headset button, and `/support`
      is refused → AC-1
- [ ] Open `/support` → four figures (2, 2, 1, 9 with their hints), five tabs, a
      search box, an agent filter, a level select and ten rows → AC-2
- [ ] Change the filters → the four figures do not change → AC-2
- [ ] Go to page 2, then search "payout" → page 1, two tickets, and the search
      is in the URL → AC-3
- [ ] Set a tab, level, agent and search, then reload → all four are kept → AC-3
- [ ] Pick filters that match nothing → "No results match these filters"; Clear
      filters empties the search box too → AC-2
- [ ] Open `/support?tickets_agent=gone` → the filter reads "Unknown agent";
      "All agents" clears it → AC-3
- [ ] Open `/support` at 390px wide → the page does not scroll sideways → AC-2
- [ ] Open TCK-1044, TCK-1043 and TCK-1042 → the actions match each status, and
      the resolved one has none → AC-4, AC-5
- [ ] Sign in as `readonly@careconnect.test` and open TCK-1043 → messages show,
      with no actions and no message box → AC-5
- [ ] On TCK-1044, Assign Agent → the agent shows and the status stays Open;
      Start Progress on an unassigned ticket → you hold it → AC-6
- [ ] On TCK-1043, Escalate to L3 → Escalated, SLA paused, and the button says
      "Already escalated to L3" → AC-7
- [ ] Resolve with a 5 character note → refused; with a valid note → Resolved,
      with the note and the time → AC-8
- [ ] Open TCK-1043 → the newest 20 messages, oldest at the top, scrolled to the
      newest. Tunde Adebayo is on the left, Chidinma Eze on the right → AC-11
- [ ] Scroll up a little, then Show older messages → 25 messages, and the one
      you were reading has not moved → AC-11
- [ ] TCK-1044 shows "Voice message. You cannot play it here." → AC-11
- [ ] Send a message → it shows as "You", the box empties and the list goes to
      it → AC-9
- [ ] TCK-1041 says "No messages yet"; send one → it appears → AC-9, AC-11
- [ ] Open `/support/TCK-9999` → the not found page → AC-10
- [ ] On TCK-1041, Resolve Ticket → the platform team warning shows before you
      send → AC-15
- [ ] **Live**: the requester replies while you type → it appears within 30
      seconds, and your text stays → AC-12
- [ ] **Live**: hide the tab, let replies arrive, come back → all of them show →
      AC-12
- [ ] **Live**: an admin with `SUPPORT.read` only opens a ticket → the messages
      show, or the refused text does and the rest works → AC-13
- [ ] **Live**: the platform team resolves the ticket while it is open → the
      actions and the box go within 30 seconds → AC-14
- [ ] **Live**: escalate in a second window while the Resolve form is open → the
      first click only shows the warning and keeps the note → AC-15
- [ ] **Live**: a colleague assigns the ticket while your Assign form is open →
      you are asked first → AC-16

## Value sources

- [ ] **Live**: a colleague's message shows their name, not "You" (checks what
      `mine` means) → AC-11
- [ ] **Live**: an unresolved ticket past its deadline reads "Breached by", and
      the state matches `slaStatus` → AC-2
- [ ] **Live**: reply on an Open ticket → the page shows whatever status the API
      returns → AC-9
- [ ] **Live**: search by reference, subject and name → note what the server
      matches → AC-3
- [ ] **Live**: a message sent just before midnight shows the right day and time
      → AC-11

## Commands

- [ ] `npx vitest run features/support features/communication` → all pass → AC-2
      to AC-16
- [ ] `npx tsc --noEmit -p .` → no errors → all

## Acceptance-criteria coverage

- Every criterion, AC-1 to AC-16, has at least one step above. AC-12, AC-14 and
  AC-16 have live steps only, and the vitest command covers them on the mock
  API.
