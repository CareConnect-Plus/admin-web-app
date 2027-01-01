# Verify: Visits & Operations · spec 0017 · updated 2027-01-01

_Steps derived from spec 0017 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

Run in all mock mode (`NEXT_PUBLIC_API_REAL=` empty) and sign in as
`anyone@careconnect.test` unless a step says otherwise. The map needs internet
access for its street tiles.

## UI / manual

- [ ] The sidebar shows Visits & Operations with Visits and Live visit map, and
      no Incidents, Matching or Devices → AC-1
- [ ] On `/visits` → cards read 20, 8, 4 and 2; six rows and "Page 1 of 4"; tabs
      All, Upcoming, Active, Completed, Missed, Canceled → AC-2
- [ ] Pick Missed → two rows with a dash for Duration; reload → the tab stays →
      AC-2
- [ ] Open VIS-00156 → Completed, 09:03 to 10:03, GPS, 4.0 stars with feedback,
      eMAR Completed and the visit note → AC-3
- [ ] Open VIS-00161 (Active), VIS-00157 (Overdue) and VIS-00167 (Upcoming) →
      dashes for what has not happened; the last two show "Not checked-in" →
      AC-3
- [ ] Open `/visits/80000000-0000-4000-8000-000000099999` → "Page not found" →
      AC-4
- [ ] On `/visits/map` → cards read 6, 3, 2 and 1; six labelled pins over the
      streets of Ikeja; Sarah Eze has a red dot, Gbemi Olatunde a dashed edge →
      AC-5
- [ ] Click Sarah Eze → red label edge, "Liveness check needs attention",
      Elapsed 32m 00s; close it → "Select a visit pin" → AC-6
- [ ] Click Daniel Obi → "Liveness check verified" and Contact Carer, which
      calls +234 810 123 4567; sign in as `readonly@careconnect.test` → no
      Contact Carer → AC-6
- [ ] Pick Opebi → two pins, "2 visits", the figures follow, the map refits →
      AC-7
- [ ] Wait 30 seconds, then press Refresh → "Updated" moves on each time → AC-8
- [ ] Tab to a pin and press Enter → its details open → AC-9
- [ ] Block `tiles.openfreemap.org` in DevTools and reload → the pins still work
      and a notice says the street map is not loading → AC-5

## Live API

Run with `NEXT_PUBLIC_API_REAL=all` and sign in as a real tenant admin.

- [ ] Open each of the six tabs on `/visits` → no error panel (an
      `INVALID_STATUS` answer means a status word is wrong) → AC-2
- [ ] The badges read Upcoming, Active, Completed, Missed, Canceled or Overdue,
      each in its colour, never a plain grey word → AC-2
- [ ] Open a visit from the list and from the dashboard's Active Visits Monitor
      → its record opens → AC-3
- [ ] Open `/visits/not-a-visit` → "Page not found", not an error panel → AC-4
- [ ] On `/visits/map`, a visit checked out today → blue pin and "Checked out";
      the four cards agree with the pins → AC-5
- [ ] Pick an area → only its visits, and the area list stays complete → AC-7

## Commands

- [ ] `npx tsc --noEmit` and `yarn lint` → no errors → all
- [ ] `npx vitest run --exclude '.claude/**' features/visits features/shell` →
      all pass → AC-1 to AC-9
