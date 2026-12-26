# 0015 · Communication module UI screens

**Status**: Assumed **Date**: 2026-12-26 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the Communication section contains, and how each of its screens behaves.
The sidebar today has a Communication section holding only a Support tickets
placeholder (scope feature 32). The Figma Communication section
(`HlaydYbHqVVzmZTPkusjmm`, node `4458:52289`, on the "Dev. Handoff, Tenant
Admin" page `4458:34970`) instead designs two pages: Safeguarding Logs (a list,
a detail with review and sign off, and a success toast) and Internal Messaging
(a conversation list, a thread, a composer, and a New Message panel). Support
has its own Figma section (`4458:53295`). No spec settles who may see and
resolve a safeguarding flag, what makes a flag overdue, who an admin may
message, or what Unread and Archived mean. The endpoints do not exist yet.

## Assumption built on

- The Figma Communication section is the structure. Communication in the tenant
  sidebar becomes an expanding group (same `ChatIcon`), listing Safeguarding
  logs (`/communication/safeguarding`) and Internal messaging
  (`/communication/messages`). `/communication` redirects to Safeguarding logs.
  The Support tickets placeholder (`/tickets`) leaves the sidebar and its page
  is removed; scope feature 32 brings it back when the Figma Support section is
  built.
- Access (`ASSUMED:`): every `/communication/*` page needs `COMMUNICATION.read`.
  Safeguarding logs also opens to `CLINICAL_MANAGEMENT.read`, because the
  Clinical Manager is the one who signs a flag off and that role holds no
  Communication grant. The review and resolve card (Mark as Under Review,
  Resolve Flag) needs `CLINICAL_MANAGEMENT.write`, matching the Figma note "Only
  a Clinical Manager can sign off" and the incident sign off (spec 0011). New
  Message, Send and Archive need `COMMUNICATION.write`. Permissions hide
  controls; readers see the records without them.
- Safeguarding statuses: Open (neutral), Under review (warning), Resolved
  (success), with the dot badge used on incidents. A flag comes from an
  incident, a message or a visit note, and shows that source and its reference.
- Overdue (`ASSUMED:`): an Open or Under review flag is overdue once 48 hours
  have passed since it was raised. The banner counts every overdue flag. A card
  shows "Overdue N days", N being the whole days past the 48 hour deadline, at
  least 1. Each overdue flag's event log has a "48-hour threshold exceeded ·
  Alert sent" entry at the deadline. Figma's banner says 2 while its metric
  cards and pages disagree; the build derives every count from the stub.
- Review and resolve: ticking Mark as Under Review moves an Open flag to Under
  review at once (event and toast). Resolve Flag needs a review note of at least
  20 characters (`ASSUMED:`, as incident sign off); it looks greyed out while
  the note is empty (`ariaDisabled` with a reason, so it is still announced),
  Cancel clears the note. Resolving records the signed in Clinical Manager and
  the time, shows the Figma toast "Flag resolved successfully" and makes the
  flag read only.
- The detail keeps the Figma "Open until formally signed off" note in every
  state, as Figma does. Figma's subtitle, patient and dates disagree between
  frames; the build shows "Patient name · Patient · Flagged <date> at <time>"
  from one record, and the label "Resolved at" (Figma writes "Resolve at" on two
  frames). Source reads "Incident · INC-00126".
- Cards show the status as a dot and a coloured word, as in Figma; the detail
  title uses the status badge. The list preview is the latest message, "You: …"
  when the admin sent it (Figma's previews do not match its threads).
- The list: All, Open, Resolved, Under review tabs (Figma order), the Filters
  date range on the raised date, 6 cards a page, the tab, range and page in the
  URL. A card opens the flag's detail at `/communication/safeguarding/<ref>`.
- Internal messaging: the left pane lists conversations, newest first, with All,
  Unread and Archived tabs and a search on name, role and the last message. The
  count badge beside Messages is the number of conversations that are not
  archived (`ASSUMED:` Figma shows 40 with three rows). An orange dot marks an
  unread conversation; opening it marks it read. The open conversation lives in
  the URL (`?c=<id>`). Archive moves a conversation to Archived; on an archived
  one the button reads Unarchive. Figma draws Archive with a plus icon; the
  build keeps it.
- The thread groups messages under a day divider: the weekday ("Thursday", today
  included, as in Figma) within the last week, else the date. It shows the
  sender's avatar on their messages and "You" with a read tick on the admin's,
  and a typing indicator when the stub says the other person is typing. Sending
  appends the message ("Just now") and clears the composer. Enter sends, Shift
  and Enter adds a line.
- New Message: a side panel with a recipient search (name or email), suggested
  recipients (carers, patients and supervisors in the stub), and a message. It
  needs a recipient and a message. Sending to someone with a conversation adds
  to it; otherwise it starts one. Either way the panel closes, the conversation
  opens, and a toast confirms.
- Emoji, Attach and the microphone are drawn as in Figma and say "coming soon"
  when pressed (`// STUB:`), since no frame designs them.
- With no conversations at all the page shows the Figma "No conversation yet"
  state with New Message. With conversations but none open, the right pane shows
  "Select a conversation" above a disabled composer, as in Figma.
- Online presence is a stub field (green dot online, grey dot away).
- Times follow `docs/design.md`, as in specs 0010 to 0014: "14:05" (24 hour) for
  message times and "2 hrs ago" for activity under 24 hours (Figma writes
  "10:16am" and "2hr ago").
- UI only. Every flag, conversation, message and person comes from typed stub
  modules in `features/communication/stubs/` marked `// STUB:`. Each screen
  takes its rows as a prop that defaults to the stub, so the Figma empty states
  ("No safeguarding flags yet", "No conversation yet") render with an empty
  list.
- Icons not in the shared set (compose, plus, read tick, emoji, attach, send,
  microphone, the filled chat bubble) are the Figma SVGs with their colours
  turned into `currentColor`, in `features/communication/components/icons.tsx`.

## Code area

- `app/(admin)/communication/**` (and removing `app/(admin)/tickets/page.tsx`)
- `features/communication/**`
- `features/shell/nav.ts` (the Communication group) and
  `features/permissions/routes.ts` (`/communication` in place of `/tickets`, and
  `/communication/safeguarding`)
- `components/patterns/side-sheet.tsx` (optional `titleClassName` and
  `divided`), `components/patterns/states/empty-state.tsx` and
  `features/finance/components/FinanceTable.tsx` (an empty state icon may be any
  SVG component, not only a lucide one)

## Requirements

Seeds only, to be replaced when `/architect` designs the module:

- The sidebar Communication group expands to Safeguarding logs and Internal
  messaging, and highlights the open page.
- Safeguarding Logs renders its Figma frames: the overdue banner, the four
  metric cards, the tabs, Filters, the flag cards with status, overdue badge,
  source and flagged by, pagination, and the empty state.
- A flag's detail renders Open, Under review and Resolved as in Figma; marking
  under review and resolving update the status, the resolution card and the
  event log, with the Figma toast on resolve.
- Internal Messaging renders the empty state, the list with tabs and search, the
  thread with day divider, read ticks and typing, the composer, Archive, and the
  New Message panel.
- Scope feature 32 (Support tickets) is not covered by this. Reconcile it with
  the Figma Support section.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect communication module` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
