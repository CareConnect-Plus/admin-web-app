# 0017 · Visits & Operations UI screens

**Status**: Assumed **Date**: 2026-12-27 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How the visit model works: its statuses, what checked in, checked out and a
liveness concern mean, and what the live map shows. Scope features 18 (incident
map & visit panel) and 19 (visit record) describe Red Zone pins, an
acknowledgement chain, biometrics and supervisor approval. The Figma Visits &
Operations section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:57715`) designs a
different model: GPS check in and check out, liveness checks and a contact
action. No spec settles which is right. The visit endpoints do not exist yet.

## Assumption built on

- The Figma section is the model. Three pages: Visits Management (`/visits`),
  Visit detail (`/visits/<ref>`) and Live Visit Map (`/visits/map`).
- Visits & Operations becomes a sidebar group with the calendar tick icon and
  two pages, Visits and Live visit map, as in the Figma. Incidents, Matching and
  Devices leave the sidebar; their placeholder routes stay, for scope features
  23 and 24.
- Every page needs `VISITS_OPERATIONS.read`. Contact Carer needs
  `VISITS_OPERATIONS.write` and is hidden without it.
- UI only. Every visit comes from `features/visits/stubs/`, marked `// STUB:`.
- **Map**: MapLibre GL JS through `@vis.gl/react-maplibre` (chosen by the
  engineer). Tiles come from OpenFreeMap's free public service, which has no
  uptime guarantee. `NEXT_PUBLIC_MAP_TILES_URL` swaps in any TileJSON that uses
  the OpenMapTiles schema. The tile service sees which area is viewed, never the
  visits.
- The map style uses the Figma's colours, held as `map-*` tokens in
  `app/globals.css` and read at runtime. Street and place names use Noto Sans,
  because the tile service has no DM Sans.
- Statuses: Upcoming neutral, Active info, Completed success, Missed warning,
  Canceled danger, Overdue warning. Overdue shows only under All (the Figma has
  no tab for it).
- Metric cards count the stub visits. Duration is the actual length, the
  scheduled length while Upcoming or Overdue, and a dash when Missed or
  Canceled.
- On the live map, an Active visit is **checked in** (green pin) until the carer
  checks out, then **checked out** (blue pin) and stays on the map until the
  visit closes. A failed liveness check adds a red dot and counts as a
  **liveness concern** instead of checked in. With no GPS the pin uses the
  patient's address and a dashed amber edge.
- Areas are neighbourhoods. The area filter lives in the URL and refits the map.
- The map refreshes every 30 seconds and on Refresh. STUB: only the clock moves.
- Pin labels sit to the right, or above near the right edge, and hide when
  zoomed far out (they return on hover, focus and selection).
- With no WebGL, the map becomes a list of the same visits. When the tiles fail
  or take over 10 seconds, the pins stay usable and a notice says so.
- The visit reference in the map panel links to the visit's record.
- Contact Carer says "Coming soon": no frame designs it.
- Sizes, colours and dates follow `docs/design.md`, so times are 24 hour
  (`10:00`).
- Copy fixed from the Figma: "Total visists", "Lonitude", and the empty state's
  text about pay bands. The page description is kept as drawn.
- No frame designs a Missed or Canceled visit's detail; they reuse the Upcoming
  layout, and only Missed shows "Not checked-in".
- **API integration (2027-01-01).** The live API now has the visit endpoints, so
  they replace `features/visits/stubs/`. This overrides the points above where
  they differ. Assumed while building, not yet decided by anyone:
    - `GET /tenant/visits`, `/visits/summary`, `/visits/{visitId}` and
      `/visits/live-map` feed the three pages. The API does the filtering,
      paging and counting. The visit page's address holds the visit's id, not
      its reference, because the API looks visits up by id.
    - The API docs name only the status UPCOMING. The other words follow the
      summary's counts: ACTIVE, COMPLETED, MISSED, CANCELLED, OVERDUE.
    - The list sends no check in time, so an Active visit shows a dash for
      Duration until check out.
    - On the map, a visit counts as checked out when its status is COMPLETED or
      its position comes from the check out. Only NEEDS_ATTENTION is a liveness
      concern; PENDING and NOT_RECORDED are shown as such, never as verified.
    - A position is where the carer checked in or out, not a moving one. The
      panel says "GPS from check in" in place of "Live GPS".
    - A visit with no position is listed under the map as "Not on the map".
    - Areas come from the API, and the figures follow the chosen area. The map
      refreshes as often as the API asks (`refreshSeconds`). When a refresh
      fails, the last visits stay with a warning.
    - Contact Carer calls the carer's phone number from the API (a `tel:` link,
      with the number below it), still only with `VISITS_OPERATIONS.write`.

## Code area

- `app/(admin)/visits/**`, `features/visits/**`
- `features/shell/nav.ts`, `features/shell/icons.tsx`
- `app/globals.css` and `design/contrast-pairs.json` (the `map-*` tokens)
- `lib/format.ts` (`formatClock`, `formatElapsed`)
- `lib/api/groups.ts` (the `visits` group), `mocks/handlers/visits.ts`,
  `mocks/fixtures/visits.ts`

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- AC-1: The sidebar shows Visits & Operations with Visits and Live visit map,
  only to admins with `VISITS_OPERATIONS.read`.
- AC-2: Visits Management shows the metric cards, six tabs, date filter, every
  Figma column, the empty state and paging. Tab, dates and page live in the URL.
- AC-3: A row opens Visit detail with timing, GPS, rating, care delivery and
  note, matching the Figma for Completed, Active, Overdue and Upcoming.
- AC-4: An unknown visit reference shows the not found page.
- AC-5: The live map shows the metric cards and one pin per active visit, with
  the carer and patient, liveness concern and GPS fallback.
- AC-6: Choosing a pin opens its details; the panel covers verified, needs
  attention, nothing selected and no active visits.
- AC-7: The area filter narrows the pins and clears a selection it hides.
- AC-8: The map refreshes every 30 seconds and on Refresh.
- AC-9: Pins work by keyboard, and a list replaces the map without WebGL.
- Scope feature 18's Red Zone pins, acknowledgement and filters, and feature
  19's biometrics chart and supervisor approval, are not covered here.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect visits and live visit map` to deliberate and ratify it. Until then
it stays flagged as an owed decision; it does not block marking the feature
`done`.
