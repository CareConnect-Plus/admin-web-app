# 0017. Visits & Operations, the visits list, record and live map

**Date**: 2027-01-01 **Status**: In Progress

## Summary

Tenant admins follow every care visit from three read only screens: a list, a
record for each visit, and a live map. The screens are built and connected to
the real API. This spec confirms the Figma and API model, and adds what admins
need to notice trouble: an Overdue tab, a search box, and a notice when a carer
fails a liveness check (proof that the carer is really there). Red Zone alerts
and shift scheduling are separate features.

## Requirements

**User stories**:

- As a tenant admin, I want to find any visit and read what happened, so that I
  can answer questions about a patient's care.
- As a tenant admin, I want to see who is on site now, and be told when
  something looks wrong, so that I can contact the carer quickly.
- As an admin who may only view visits, I want to read them without controls I
  cannot use.

**Acceptance criteria** (AC-1 to AC-10 are built; the parts marked _new_ and
AC-11 to AC-16 are not):

- **AC-1**: A tenant admin with `VISITS_OPERATIONS.read` sees Visits &
  Operations in the sidebar, with Visits and Live visit map. Nobody on the
  platform portal can.
- **AC-2**: The list shows four figures and the visits, six to a page, with
  status tabs and a date filter. Tab, dates and page live in the URL.
- **AC-3**: A row opens the visit's record: timing, check in and check out with
  GPS, rating, care delivery and note. Anything missing shows a dash that a
  screen reader can explain.
- **AC-4**: An unknown visit shows the not found page.
- **AC-5**: The live map shows a pin for each visit on site or checked out
  today, with the carer, the patient, and a mark for a liveness concern or a
  missing GPS. A visit with no position is listed under the map.
- **AC-6**: Choosing a pin opens its details. They say where the position comes
  from, and never call an unchecked carer verified.
- **AC-7**: The area filter narrows the pins, the list under the map and the
  figures, and clears a selection it hides.
- **AC-8**: The map refreshes as often as the API asks, and on Refresh.
- **AC-9**: Pins work by keyboard, and a list replaces the map when the browser
  cannot draw it. Pins still work when the street tiles fail.
- **AC-10**: Contact Carer calls the carer's number. The button and the number
  show only with `VISITS_OPERATIONS.write`.
- **AC-11** _(new)_: The tabs include Overdue, between Active and Completed.
- **AC-12** _(new)_: The list can be searched by patient name, patient code,
  visit ID or carer name, together with the tab and dates. The text never enters
  the URL.
- **AC-13** _(new)_: A cancelled visit's record shows its reason, or "No reason
  recorded".
- **AC-14** _(new)_: When a visit newly becomes a liveness concern, in any area,
  the map page shows a notice naming the carer with a button that opens the
  visit. A screen reader reads it out. Concerns already there when the page
  opened raise no notice.
- **AC-15** _(new)_: The map keeps refreshing while its tab is hidden, and the
  tab title shows how many notices are open. Hidden refreshes stop after 30
  minutes without a click or key press in the portal, or sooner when the
  session's own idle limit is shorter. They start again on return, or on a click
  or key press in another portal tab.
- **AC-16** _(new)_: When refreshing has failed for 2 minutes, being offline
  included, a red banner says how old the visits are and offers Try again. The
  visits stay on screen. If the API refuses access, the visits, notices and
  title count go at once.
- **AC-17** _(changed)_: Active visits counts only visits in progress. Checked
  in leaves out liveness concerns. The four figures always agree with the pins
  and the list under the map.

## Decision

**Chosen option**: Option 2, keep what is built and add the safety pieces.

The Figma and the live API are the model for this module. Scope features 18 and
19 shrink to match. Red Zone alerts move to their own feature, and shift
scheduling stays with Carer matching (feature 23).

**Implementation skills**: `tanstack-query` · `msw`

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model sketch**: the API owns all data and this portal only reads it, so
there is no migration. Types come from `lib/api/openapi.json` through
`features/visits/types.ts`.

| Entity              | Key                          | How many                                   | Main fields                                                                        |
| ------------------- | ---------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| Visit               | `id` (`visitRef` for people) | many per patient, one carer or none        | `status`, scheduled start and end, `actualMinutes`, `serviceType`                  |
| Visit record        | the visit's `id`             | one per visit                              | check in, check out, `emarStatus`, PIN, incident flag, `visitNote`, `cancelReason` |
| Check in, check out | part of the record           | one of each at most                        | `at` always; latitude and longitude may be missing                                 |
| Rating              | part of the record           | one at most                                | `score`, `feedback`, `ratedAt`                                                     |
| Map pin             | `visitId`                    | one per visit on site or checked out today | position and `locationSource`, `livenessStatus`, `area`, `address`, `carerPhone`   |

**State transitions** (the API decides them, this portal only shows them):

- Visit: Upcoming → Active (check in) → Completed (check out). Upcoming can also
  become Overdue, Missed or Cancelled. Overdue can still become Active.
- On the map, each visit is exactly one of these, tested in this order:
    1. **Checked out**: `visitStatus` is COMPLETED or `locationSource` is
       CHECK_OUT. Blue pin, no red dot.
    2. **Liveness concern**: `livenessStatus` is NEEDS_ATTENTION. Green pin with
       a red dot.
    3. **Checked in**: everything else. Green pin. PENDING and NOT_RECORDED say
       so in the panel.

**API surface**: all GET, under `/api/v1/admin/tenant/visits`, with a bearer
token and `VISITS_OPERATIONS.read`.

| Endpoint     | Key inputs                                                | Used for           | Key errors                             |
| ------------ | --------------------------------------------------------- | ------------------ | -------------------------------------- |
| `/`          | `status`, `search`, `from`, `to`, `page` (from 0), `size` | The list           | `INVALID_STATUS`, `INVALID_DATE_RANGE` |
| `/summary`   | none                                                      | The list's figures |                                        |
| `/{visitId}` | the visit's id                                            | The record         | `VISIT_NOT_FOUND`                      |
| `/live-map`  | none; never send `area`                                   | The map            |                                        |

**Value sourcing** (the new values, and the built ones that are not plain
fields):

| Action         | Value                            | Source                                                                                                                                                                                                                                                                                                               |
| -------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List tabs      | The status to ask for            | `VISIT_STATUSES`. The docs name only UPCOMING; the others follow the summary's fields and are marked ASSUMED                                                                                                                                                                                                         |
| List           | Duration                         | `actualMinutes`; `scheduledMinutes` while Upcoming or Overdue; a dash otherwise                                                                                                                                                                                                                                      |
| List search    | Matching visits                  | `search` on the list call, from the text on the page                                                                                                                                                                                                                                                                 |
| Record         | Cancel reason                    | `cancelReason`, shown only when `status` is CANCELLED                                                                                                                                                                                                                                                                |
| Map            | Pins and figures for an area     | The full answer, filtered on screen by `area`. A pin with no `area` shows only under All areas                                                                                                                                                                                                                       |
| Map            | The list of areas                | `areas`, plus the one in the URL when it is not there                                                                                                                                                                                                                                                                |
| Map            | The four figures                 | Counted from the shown visits by the states above. Active is checked in plus liveness concerns. The API's `summary` is not used                                                                                                                                                                                      |
| Map            | "Updated" time                   | The API's `updatedAt`, else when the answer arrived                                                                                                                                                                                                                                                                  |
| Map            | Elapsed time                     | `elapsedSeconds`                                                                                                                                                                                                                                                                                                     |
| Map            | How often to refresh             | `refreshSeconds`, else 30                                                                                                                                                                                                                                                                                            |
| Notice         | Which concerns are new           | Visits that are a liveness concern in this answer and were not in the last successful one. The starting point is the first answer after the map is first opened since sign in. The last concerns, and the open and dismissed notices, are kept in memory while the admin visits other pages, and cleared at sign out |
| Notice         | The carer's name                 | `carer.name`, else "A carer"                                                                                                                                                                                                                                                                                         |
| Notice         | The order                        | When this page noticed the concern, newest first, then `livenessAt`                                                                                                                                                                                                                                                  |
| Tab title      | The count                        | The number of open notices                                                                                                                                                                                                                                                                                           |
| Hidden refresh | Time since the last click or key | The newest click or key press in any open portal tab, shared with `BroadcastChannel` (a browser feature for tabs of one site). Opening the map, or returning to its tab, counts too                                                                                                                                  |
| Hidden refresh | The limit                        | 30 minutes, or the session's `idleTimeoutMinutes` when shorter. It comes with the tokens at sign in and each token refresh; `lib/api/session.ts` has to start keeping it                                                                                                                                             |
| Stale banner   | When it shows                    | The latest attempt failed, and 2 minutes have passed since the newest of: the last successful answer, opening the page, and refreshes starting again after a pause. A timer on the page checks it, so it does not wait for a request                                                                                 |
| Stale banner   | How old the visits are           | The browser's clock now, less when the last successful answer arrived (`dataUpdatedAt`). Never `updatedAt`, whose clock may differ                                                                                                                                                                                   |
| Contact Carer  | The number                       | `carerPhone`; with none, "No phone number is recorded for this carer."                                                                                                                                                                                                                                               |

**Key rules**:

- _Notices._ They sit in one strip above the map: "Liveness concern: Sarah Eze
  needs attention.", with Open and Dismiss. The newest three show, then an "and
  2 more" button that shows the rest. A notice closes when it is opened or
  dismissed, or when the visit stops being a concern or leaves the answer. A
  visit that recovers, or leaves, and then comes back as a concern raises a new
  one.
- _A visit that leaves the map._ If it was selected, the selection clears, and
  it does not open again by itself.
- _Opening a notice._ If the area filter hides the visit, it goes back to All
  areas first.
- _Tab title._ "(2) Live visit map" with open notices, "Paused · Live visit map"
  once hidden refreshes stop, and "(2) Paused · Live visit map" with both. The
  plain title otherwise, and again on leaving the page. Never a name.
- _Hidden tab._ The limit counts from the last click or key press, not from when
  the tab was hidden. Coming back refreshes at once. While paused, nothing
  automatic sends a request, a returning connection included. A visible map is
  never paused. Browsers may slow a hidden tab to about one refresh a minute.
- _Query settings._ The live map query sets `retry: false`, because the library
  holds a retry until the tab is visible, which would stall every later refresh.
  It sets `networkMode: "always"`, so being offline counts as a failure and not
  as a silent wait.
- _Failed refresh._ Until the banner is due, the small warning line stays as
  built. The banner replaces it until a refresh works. It tries again on its own
  too, except after the API refuses access: then refreshing stops.
- _Words._ The map, its list, the panel and the empty state say "visits", not
  "active visits", because checked out ones are there too.
- _Search._ Same as People & Care: 300 ms after typing, back to page 1, at most
  100 characters, and its own "no match" state with a clear button.
- _Unknown words._ A status the portal does not know shows as plain grey words.
- _Positions._ A pin marks where the carer checked in or out, or the patient's
  address. It never moves, so the words never say "live GPS".
- _Street tiles._ OpenFreeMap. `NEXT_PUBLIC_MAP_TILES_URL` changes the tiles,
  but the map's fonts (`GLYPHS_URL` in `mapStyle.ts`) are still fixed to
  OpenFreeMap.

**Security model** (Nigeria Data Protection Act, NDPA; health data counts as
sensitive):

- The server enforces permissions and keeps visits inside their organisation.
  The portal only hides controls.
- Readers see patient addresses. Only `VISITS_OPERATIONS.write` sees carer phone
  numbers, but the API sends them to every reader today, so hiding them is not
  real protection until the backend changes.
- Names, search text and phone numbers never go into the URL, the tab title or
  logs. Visit ids and area names may be in the URL.
- The tile service sees which streets are viewed, never the visits.
- The server should keep an audit trail of who viewed a visit. This portal
  cannot prove that it does.

**Configuration required**: none new.

**Critical test scenarios**:

- A visit becomes a concern between two refreshes, in an area the filter hides:
  one notice shows, and Open selects it under All areas, verifies **AC-14**,
  **AC-7**
- A concern already there on opening raises no notice; one that recovers and
  fails again does, verifies **AC-14**
- The hidden tab keeps refreshing, stops 30 minutes after the last key press,
  and refreshes at once on return. A key press in another portal tab keeps it
  going, verifies **AC-15**
- One request fails while the tab is hidden, and the next refresh still happens,
  verifies **AC-15**
- Access is refused with notices open: no carer name is left on screen, and the
  title is plain, verifies **AC-16**
- The admin reads a visit's record and returns: a concern that began meanwhile
  raises a notice, and a dismissed one does not come back, verifies **AC-14**
- The browser goes offline, or refreshing fails, for 2 minutes, then works: the
  banner comes, gives the age, and goes, verifies **AC-16**
- A checked out visit that never passed its check counts once, as checked out,
  and raises no notice, verifies **AC-17**
- A read only admin sees no phone number, and a platform admin is refused,
  verifies **AC-10**, **AC-1**

## Build plan

The screens exist, so each step is one small strand through API call, mock,
screen and test. What helps a patient soonest comes first.

1. Run the "Live API" steps in [verify.md](verify.md) with a tenant login and
   correct any status word the server refuses. The other steps need not wait for
   it, but release does, satisfies **AC-2**, **AC-4**, **AC-5**
2. Overdue tab, satisfies **AC-11**
3. Load every area once, filter on screen, and count the figures from the three
   map states. Remove `area` from the API call, and fix the "active visits"
   wording, satisfies **AC-17**, **AC-7**
4. Liveness notices. Give the mock a visit that becomes a concern after a
   minute, satisfies **AC-14**
5. Hidden refresh, its idle limit, and the tab title. The click and key tracker
   sits in the admin shell, so every portal tab reports to it, satisfies
   **AC-15**
6. Stale banner after 2 minutes, satisfies **AC-16**
7. Search box on the list, and in the mock, satisfies **AC-12**
8. Cancel reason on the record. Give the mock's cancelled visit one, satisfies
   **AC-13**
9. Update `verify.md` for AC-11 to AC-17, then run the full checks for what is
   already built, satisfies **AC-1** to **AC-10**

## Code area

- `features/visits/**`, `app/(admin)/visits/**`
- `mocks/handlers/visits.ts`, `mocks/fixtures/visits.ts`, `lib/api/groups.ts`
- `features/shell/nav.ts`, `features/permissions/routes.ts`
- `features/shell/components/AppShell.tsx` (the click and key tracker),
  `lib/api/session.ts` (the session's idle limit)
- `app/globals.css` and `design/contrast-pairs.json` (the `map-*` tokens)

## Consequences

**Positive**:

- An overdue visit or a new liveness concern is harder to miss.
- The figures, the pins and the details can no longer disagree.
- Nothing on screen pretends to be live, or checked, when it is not.

**Negative / tradeoffs**:

- Scope features 18 and 19 promise less than the FRD (the product requirements):
  no Red Zone pins, biometrics chart, GPS log or supervisor approval for now.
- The search box, Overdue tab, notices, banner and the Active figure differ from
  the Figma.
- A visible map keeps refreshing, so it may keep an unattended session open.
  Session safeguards (feature 11) has to settle that.
- Notices work only while the map page is open, and once the idle limit passes a
  hidden map goes quiet.
- Calls to carers are not recorded.
- The free tile service may fail. Pins then sit on a plain background.
- Search text is lost when you open a visit and come back.

**Neutral**:

- Every refresh loads all areas, even when one is chosen.

## Follow-up

Questions and requests for the backend team:

- [ ] Confirm the visit status words, and whether a visit is COMPLETED as soon
      as the carer checks out.
- [ ] Confirm that timed refreshes do not count as session activity.
- [ ] Send `carerPhone` only to admins with write access.
- [ ] Record who viewed a visit in the audit trail.
- [ ] Send the GPS log, biometric readings, full eMAR and supervisor approval
      for a visit, so the record can show them.
- [ ] Connect `/command/incident-map` to real incidents. It returns sample data
      today.
- [ ] Add a way to record that an admin contacted a carer.

Others:

- [ ] Design Red Zone alerts as their own feature once that endpoint is real.
- [ ] Tell Session safeguards (feature 11) about the map's refreshes.
- [ ] Ask the designer to review the additions, and the list's description,
      which still talks about patient records.
- [ ] Before launch, decide whether the free tile service is reliable enough.
