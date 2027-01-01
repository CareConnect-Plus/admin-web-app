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
      All, Upcoming, Active, Overdue, Completed, Missed, Canceled → AC-2, AC-11
- [ ] Pick Overdue → only VIS-00157, and the URL says `visits_tab=overdue` →
      AC-11
- [ ] At phone width → the tabs scroll inside their strip, and the page does not
      scroll sideways → AC-11
- [ ] Search "aderomoye", then "PC-000125", "vis-00156" and "daniel obi" → 2, 2,
      1 and 2 rows; the URL never holds the text → AC-12
- [ ] Go to page 2, then search "sarah" → back to page 1 with 4 rows; pick
      Completed → 2 rows → AC-12
- [ ] Search "zzzz" → "No results match these filters"; Clear filters → the box
      empties and every visit is back → AC-12
- [ ] Pick Missed → two rows with a dash for Duration; reload → the tab stays →
      AC-2
- [ ] Open VIS-00156 → Completed, 09:03 to 10:03, GPS, 4.0 stars with feedback,
      eMAR Completed and the visit note → AC-3
- [ ] Open VIS-00161 (Active), VIS-00157 (Overdue) and VIS-00167 (Upcoming) →
      dashes for what has not happened; the last two show "Not checked-in" →
      AC-3
- [ ] Open VIS-00151 (Canceled) → a Cancellation card with its reason; VIS-00156
      has no such card → AC-13
- [ ] Open `/visits/80000000-0000-4000-8000-000000099999` → "Page not found" →
      AC-4
- [ ] On `/visits/map` → cards read 4, 3, 2 and 1; six labelled pins over the
      streets of Ikeja; Sarah Eze has a red dot, Gbemi Olatunde a dashed edge →
      AC-5
- [ ] Click Sarah Eze → red label edge, "Liveness check needs attention",
      Elapsed 32m 00s; close it → "Select a visit pin" → AC-6
- [ ] Click Daniel Obi → "Liveness check verified" and Contact Carer, which
      calls +234 810 123 4567; sign in as `readonly@careconnect.test` → no
      Contact Carer → AC-6
- [ ] Pick Opebi → two pins, "2 visits", the figures follow at once with no new
      request, the map refits → AC-7
- [ ] Wait 30 seconds, then press Refresh → "Updated" moves on each time → AC-8
- [ ] Tab to a pin and press Enter → its details open → AC-9
- [ ] Block `tiles.openfreemap.org` in DevTools and reload → the pins still work
      and a notice says the street map is not loading → AC-5

Live visit map, watching for trouble. In mock mode Mary Adekunle fails her check
one minute after the map first opens.

- [ ] Open the map → Sarah Eze is a concern already, and no notice shows → AC-14
- [ ] Pick Oregun and wait up to 90 seconds → "Liveness concern: Mary Adekunle
      needs attention.", and the tab title is "(1) Live visit map" → AC-14,
      AC-15
- [ ] Press Open → back to All areas, Mary's details show, the notice and the
      count go → AC-14, AC-7
- [ ] Reload, go to `/visits` by the sidebar after the map opens, wait 90
      seconds and come back → Mary's notice shows; Dismiss it, leave and come
      back → it stays closed → AC-14
- [ ] Sign out and in, then open the map → no notice for anyone → AC-14
- [ ] Hide the tab for 2 minutes → the Network panel shows refreshes going on
      (about one a minute) → AC-15
- [ ] Leave it hidden for 30 minutes without using the portal → the title starts
      "Paused · " and requests stop; return → it refreshes at once → AC-15
- [ ] Do the same, but press a key in another portal tab after 20 minutes → it
      is not paused at 30 → AC-15
- [ ] Give the session a 5 minute idle limit and refresh its token → the hidden
      map pauses after 5 minutes → AC-15
- [ ] Block the `live-map` request → a small warning first, then after 2 minutes
      a red banner with the age; the visits stay → AC-16
- [ ] Unblock it and press Try again → the banner goes → AC-16
- [ ] Take away the admin's visits access while a notice is open → no names, no
      notice, a plain title, and no more refreshes → AC-16
- [ ] Add up the cards in any area → Active is Checked in plus Liveness concern,
      and Active plus Checked out is the number of visits shown → AC-17

## Live API

Run with `NEXT_PUBLIC_API_REAL=all` and sign in as a real tenant admin.

- [ ] Open each of the seven tabs on `/visits` → no error panel (an
      `INVALID_STATUS` answer means a status word is wrong) → AC-2
- [ ] The badges read Upcoming, Active, Completed, Missed, Canceled or Overdue,
      each in its colour, never a plain grey word → AC-2
- [ ] Search by a patient's name, patient code, visit ID and carer name, each
      with a tab picked → only matching visits → AC-12
- [ ] Open a canceled visit → its reason, or "No reason recorded" → AC-13
- [ ] Open a visit from the list and from the dashboard's Active Visits Monitor
      → its record opens → AC-3
- [ ] Open `/visits/not-a-visit` → "Page not found", not an error panel → AC-4
- [ ] On `/visits/map`, a visit checked out today → blue pin and "Checked out";
      the four cards agree with the pins → AC-5
- [ ] Pick an area → only its visits, and the area list stays complete → AC-7

## Commands

- [ ] `npx tsc --noEmit` and `yarn lint` → no errors → all
- [ ] `npx vitest run --exclude '.claude/**' features/visits features/shell lib`
      → all pass → AC-1 to AC-17
