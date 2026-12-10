# 0008. Session management: decision record

Back to the build spec: [index.md](index.md).

## Context

Admins on both portals need to see who is signed in and end access quickly (a
lost device, a staff member leaving, an account under review). Today
`/settings/sessions` is a "coming soon" placeholder, though its route permission
(`ACCESS_MANAGEMENT.read`) and domain types already exist.

The backend is ahead of the frontend here: five documented endpoints per portal
(list, summary, details, terminate, per session idle timeout), with error codes
named in the Swagger docs. The committed snapshot is slightly behind the live
contract (a schema rename and new enums), so the types must move first.

The design has five frames: list empty, list filled, details, the terminate
confirm (content only) and the app wide toast. Several things the API supports
or the screens need are not drawn: search, the Filters panel, ended session
details, what a reader sees, and the tenant portal variant. The engineer asked
for a pixel perfect build, while every built screen follows `docs/design.md`
sizes, which differ from the frames.

Scope row 11 ("Session safeguards") covers a different job: warning the signed
in admin before their own session ends. Its numbers (a 4 hour cap) disagree with
the backend (a 12 hour cap and a configurable idle default).

## Options considered

### Option 1: List page plus details page, per the Figma

Two routes, the details page holding the timeout form and Terminate.

**Pros**: matches the frames and the breadcrumb; each session has a shareable
URL; mirrors role management, so the patterns are known. **Cons**: one extra
navigation to end a session.

### Option 2: List with a side panel for details

Open details in a drawer over the list.

**Pros**: faster scanning and ending of several sessions. **Cons**: departs from
the frames (which draw a full page with a breadcrumb); no drawer pattern exists
in the kit yet; the timeout form is cramped in a panel.

### Option 3: Terminate from the list row as well

Add a row action menu with Terminate, keeping the details page.

**Pros**: one click fewer for the common action. **Cons**: not in the frames; a
destructive action on a dense row invites mistakes; doubles the places that must
handle the 409 race.

## Rationale

Option 1 follows the frames the engineer supplied and the role management
precedent, so the build is mostly composition of existing table, dialog, radio
card and page patterns on the live API. The extra click to end a session is a
fair price for a confirm step on a destructive action. Options 2 and 3 can come
later if admins ask, without changing the API layer.

Choices made with the engineer:

- A separate scope feature, leaving row 11 for the signed in admin's own
  warnings; they share nothing but the word "session".
- All as the default tab (as drawn), always sent explicitly, because the
  backend's default is `ACTIVE`.
- Named ended statuses instead of one "Inactive": an admin checking whether
  someone was kicked out needs the reason; the cost is a small departure from
  the frame.
- Search and an "Ended status" filter, because the API supports both and a table
  of hundreds of sessions is unusable without them.
- Platform sessions only for the Super Admin until the all tenants view is
  designed.
- A 30 second refetch while visible: "Last activity" and the counts are the
  point of the screen, and a timer costs far less than realtime (feature 17).
- `ACCESS_MANAGEMENT.write` for terminate and timeout: they act on access, but
  they are not configuration like role editing.
- Own session marked "This device" with no Terminate, since the backend refuses
  it; Sign out already exists in the account menu.
- After terminate, stay on the page and show the ended view, with the Figma
  toast copy rather than the backend `message`, so copy stays under design's
  control.
- A free number override from 5 to 720 with "Expires" added, because the API
  gives both and the admin's next question is "when does it end?".
- 409 `SESSION_NOT_ACTIVE` treated as information, not an error: the goal
  (session ended) is already met.
- The fidelity rule from spec 0007 (Figma for layout, spacing and copy;
  design.md for sizes and tokens), so these screens sit flush with Roles in the
  same Settings menu.
- The toast gets a pixel check in the shared primitive rather than a session
  specific variant, so all toasts stay one component.

Calls made in the spec without a question: the query key factory keyed by portal
(runner up: invalidate everything on portal switch); replacing the details cache
from write responses rather than refetching (the response is the truth and saves
a call; runner up: invalidate and refetch); a 300 ms search debounce (the table
pattern's default); "Not recorded" for null fields (runner up: an empty cell,
which reads as a loading bug); the "Session timeout updated" toast copy, since
no frame exists.
