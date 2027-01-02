# Verify: Escalated support tickets · spec 0027 · updated 2027-01-02

_Steps derived from spec 0027 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in as
`platform@careconnect.test` unless a step says otherwise. Steps marked **Live**
need the real API and a Super Admin login.

## UI / manual

- [ ] Support is in the sidebar and opens `/escalations`; a tenant admin is
      refused there → AC-1
- [ ] The figures read 5, 2, 1 and 3 → AC-2
- [ ] Search "bulk" → only TCK-1042, and the search is in the URL; reload → it
      is kept → AC-2
- [ ] Set a tab, an engineer and a search → they combine, and the page goes back
      to 1 → AC-2
- [ ] Search for something unknown → Clear filters empties the box and shows
      every ticket → AC-2
- [ ] Open `/escalations?engineer=gone`, then Filters → "Unknown engineer";
      Reset clears it → AC-2
- [ ] TCK-1044's deadline is in danger text, and a finished ticket reads Met →
      AC-3
- [ ] Open a ticket in each status → the details, log and actions match it →
      AC-4, AC-5
- [ ] Assign, start and resolve a ticket → each shows at once, with a toast and
      a log entry → AC-6, AC-10
- [ ] Open `/escalations/nope` → the not found page → AC-9
- [ ] **Live**: a role with `SUPPORT_ESCALATION.read` only → no actions → AC-7
- [ ] **Live**: a platform with no L3 tickets → "No support ticket yet" → AC-8
- [ ] **Live**: a role that cannot list admins → only you are offered, with the
      hint → AC-11
- [ ] **Live**: the organisation resolves the ticket while your Resolve form is
      open → nothing is sent → AC-12

## Value sources

- [ ] **Live**: start a ticket nobody holds → check that it becomes yours → AC-6
- [ ] **Live**: resolve a ticket → the organisation's ticket resolves too →
      AC-10

## Commands

- [ ] `npx vitest run features/escalations` → all pass → AC-1 to AC-12

## Acceptance-criteria coverage

- Every criterion, AC-1 to AC-12, has at least one step above.
