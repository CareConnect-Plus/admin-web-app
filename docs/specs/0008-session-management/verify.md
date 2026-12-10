# Verify: Session management · spec 0008 · updated 2026-12-10

_Steps derived from spec 0008 acceptance criteria and its Value sourcing table.
`/check verify` runs these; `/test` locks the durable ones._

To drive the mocks yourself, run an all mock server (`NEXT_PUBLIC_API_REAL=`)
and sign in with a `@careconnect.test` email, code `123456`. Useful admins:
`platform@` (platform, full access), `viewer@` (platform, read only access),
`someone@` (tenant admin), `readonly@` (tenant, no access management).

## UI / manual

- [ ] As `platform@`, open `/settings/sessions` → title "Session Management",
      the description, and three cards Active Sessions, Unique Users, Sessions
      Terminated Today with numbers → AC-1
- [ ] DevTools Network: the list and summary go to `/api/v1/admin/sys/...`, and
      neither sends `scope` → AC-1
- [ ] Sign in as `someone@` (tenant) → same screen, calls go to
      `/api/v1/admin/tenant/...` → AC-1
- [ ] The list call sends `status=ALL` on first load, never no status → AC-2
- [ ] Click Active, then Inactive → the URL shows `tab=active` / `tab=inactive`,
      the call sends `ACTIVE` / `ENDED`, and the page goes back to 1 → AC-2
- [ ] Columns read User (name over email), Role, Device, IP Address, Last
      Activity, Status; no avatar, no Organization column → AC-3
- [ ] Ended rows show "Logged out", "Expired", "Terminated" or "Revoked" in a
      neutral badge, never "Inactive" → AC-3
- [ ] Find a row with no name (email as the main line) and rows with "Not
      recorded" in muted text for role, device or IP → AC-3
- [ ] Click anywhere on a row → opens `/settings/sessions/<id>`; cmd click opens
      a new tab → AC-3
- [ ] Your own row shows the neutral "This device" badge, and so does its
      details page → AC-4
- [ ] Type "sequoia" in the search → after about 300 ms the URL shows `q=`, the
      call sends `search=sequoia`, the page resets to 1, and the Filters count
      does not change → AC-5
- [ ] Type only spaces → no `search` param is sent; the box stops at 100
      characters → AC-5
- [ ] Filters → Ended status "Expired" → Apply → the tab moves to Inactive in one
      URL update, the call sends `EXPIRED`, Filters shows 1 → AC-6
- [ ] Then click All → the filter clears in the same update → AC-6
- [ ] Open `?tab=all&endedStatus=EXPIRED` directly → it is rewritten to
      `tab=inactive` → AC-6
- [ ] With the filter on, Filters → Reset → stays on Inactive, sends `ENDED` →
      AC-6
- [ ] Search for "zzzz" → the no results panel; Clear filters returns to All
      with no search and no filter → AC-6, AC-8
- [ ] Next and Previous move pages; "Page X of Y" is right; Previous is blocked
      on page 1 and Next on the last page; open `?page=99` → clamped to the
      last page → AC-7
- [ ] Throttle the network → skeleton rows on first load; on a page change the
      old rows stay with the thin busy bar → AC-8
- [ ] In MSW, make the list return 0 items with no search and no filter → the
      sessions icon, "No active sessions", its text, and no button; the paging
      row reads "Page 1 of 1", both blocked → AC-7, AC-8
- [ ] Make the list fail → inline error with Retry; make the summary fail → an
      inline error with Retry in place of the cards → AC-8
- [ ] Leave the list open 30 s → list and summary refetch; switch to another
      browser tab for over 30 s → no calls; come back → one refetch → AC-9
- [ ] Leave the page open over a minute with no data change → "2 mins ago"
      becomes "3 mins ago" → AC-9
- [ ] Open an active session → breadcrumb settings icon › Sessions › Session
      details, "Session Details" and its description, the top card with name,
      email, status, then Role, Browser & operating system, Last activity,
      Organization, IP address, Session ID → AC-10
- [ ] Details of an active session poll every 30 s; an ended one does not → AC-9
- [ ] Terminate shows only for an active session that is not yours, for an admin
      with `ACCESS_MANAGEMENT.write` → AC-11
- [ ] Terminate → the trash icon dialog with the exact copy, Cancel and
      "Terminate session"; confirm → pending state, then the dialog closes, the
      badge reads Terminated, the "Session ended" card shows, and the toast reads
      "Session terminated successfully" with its body → AC-12, AC-16
- [ ] Back on the list, the row now reads Terminated and Sessions Terminated
      Today went up by one → AC-12
- [ ] Timeout card: Platform default (with "N minutes of inactivity" and a
      Default badge) and Override with a Minutes box → AC-13
- [ ] Click and type in the Minutes box → the radio never changes; the box is
      blocked while Platform default is picked → AC-13
- [ ] Type 60 under Override, switch to Platform default and back → 60 is still
      there → AC-13
- [ ] The footer reads "Current effective timeout: N minutes · Expires HH:mm"
      (date and time when the expiry is not today in Lagos) → AC-13
- [ ] Save Changes is blocked with "No changes yet" until something changes;
      Override with the default's own number can be saved → AC-14
- [ ] Enter 4 or 721 or 12.5 → "Enter a timeout between 5 and 720 minutes." on
      blur or submit → AC-14
- [ ] Save 60 → the request body is `{"idleTimeoutMinutes":60}`, the toast reads
      "Session timeout updated", and Save goes back to blocked; choose Platform
      default and save → body `{"idleTimeoutMinutes":null}` → AC-14
- [ ] Make the timeout call answer 400 `INVALID_TIMEOUT` with
      `details {min: 10, max: 60}` → the field reads "between 10 and 60" →
      AC-14
- [ ] As `viewer@` (read only) → list and details show, no Terminate, and the
      timeout card is read only: "Signs out after N minutes of inactivity", the
      Default or Override badge and the footer → AC-15, AC-18
- [ ] An ended session shows the "Session ended" card with Ended at, Reason and
      Ended by (only when present) and no Terminate → AC-16
- [ ] Two tabs: terminate a session in one, then terminate or save in the other
      → info toast "This session has already ended.", the dialog closes, the
      ended view shows → AC-17
- [ ] Make terminate answer 409 `CANNOT_TERMINATE_OWN_SESSION` → error toast
      "You cannot end your own session.", dialog closes → AC-17
- [ ] Open `/settings/sessions/SES-NOPE` → "This session no longer exists" with
      Back to Sessions → AC-17
- [ ] Take the network offline and terminate → error toast "Could not terminate
      session", the dialog stays open → AC-17
- [ ] As `readonly@` (no access management) → `/settings/sessions` and a
      details URL show access denied → AC-18
- [ ] At 1440 wide, compare the list, empty, details and confirm screens with
      frames `4064:40889`, `4064:40812`, `4064:41007`, `4064:41213` → AC-19
- [ ] Each toast tone (success, error, warning, info) shows a solid icon, title,
      body and close as in frame `4064:41227` → AC-20

## Value sourcing

- [ ] Sign in on each portal and confirm the path prefix follows the portal, not
      the URL you came from → `adminPath`
- [ ] Set `endedStatus` and a non Inactive tab together → the status sent is the
      filter, never the tab
- [ ] Search with padding (" sequoia ") → the sent `search` is trimmed
- [ ] On page 2 → the call sends `page=1` (0 based)
- [ ] Filters count stays 0 with a search and with any tab → filter only
- [ ] "Page X of Y" uses the URL page and `totalPages`
- [ ] "N mins ago" follows `lastActivityAt` and moves with the clock
- [ ] A status the backend adds later renders as a readable neutral badge
- [ ] "This device" follows `current`, nothing else
- [ ] Null role, device or IP shows "Not recorded"
- [ ] The three cards follow `SessionSummary` fields
- [ ] Organization comes from `organisationName`
- [ ] Terminate shows only when active, not `current`, and write is held
- [ ] "Platform default" minutes follow `defaultIdleTimeoutMinutes`
- [ ] The form opens from `idleTimeoutOverridden` and `idleTimeoutMinutes`
- [ ] "Current effective timeout" shows `idleTimeoutMinutes`, override or default
- [ ] "Expires" uses `expiresAt`; set it to just after midnight Lagos time while
      it is still the previous day in UTC → the date and time form shows
      correctly; null hides "· Expires"
- [ ] The success toast copy is the Figma text, not the response `message`
- [ ] Ended card reason labels follow `endedReason` (null shows "Not recorded")
- [ ] The poll interval is `SESSIONS_REFETCH_MS` (30 s)

## Commands

- [ ] `yarn test` → all pass (types tests cover AC-22) → AC-21, AC-22
- [ ] `npx tsc --noEmit` → no errors → AC-22
- [ ] `yarn lint` → clean
- [ ] `yarn build` → both session routes build

## Acceptance-criteria coverage

- AC-1 to AC-9: list steps above · AC-10 to AC-17: details steps · AC-18: the
  `viewer@` and `readonly@` steps · AC-19, AC-20: frame and toast steps · AC-21,
  AC-22: Commands
