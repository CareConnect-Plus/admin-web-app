# Verify: Communication module UI · spec 0015 · updated 2026-12-26

_Steps derived from spec 0015's requirement seeds and assumptions.
`/check verify` runs these; `/test` locks the durable ones. Run in all mock mode
and sign in with a `@careconnect.test` email (code `123456`)._

## UI / manual

- [ ] As `anyone@careconnect.test`, open the sidebar → Communication expands to
      Safeguarding logs and Internal messaging; Support tickets is gone →
      navigation
- [ ] Visit `/communication` → lands on `/communication/safeguarding`, which is
      highlighted in the sidebar → navigation
- [ ] `/communication/safeguarding` → banner "3 unresolved flags exceeded the
      48-hour threshold"; Total 13, Open 4, Under review 3, Resolved 6 → list
- [ ] Same page → six cards, Page 1 of 3; SG-00043 and SG-00045 show "Overdue 3
      days", SG-00044 shows none; each card shows source, reference, date and
      flagged by → list
- [ ] Tabs read All, Open, Resolved, Under review; choosing Resolved shows only
      resolved cards; the tab and page stay in the URL after a refresh → list
- [ ] Filters → a date range with no flags shows the no results state → list
- [ ] Click SG-00042 → breadcrumb Communication › Safeguarding logs ›
      Safeguarding detail; "Grace Eze · Patient · Flagged 5 Dec 2026 at 08:42";
      Source "Incident · INC-00126"; event log has "48-hour threshold exceeded ·
      Alert sent" above "Incident raised by Sarah Eze" → detail (open)
- [ ] As `clinical@careconnect.test` on SG-00042 → Resolve Flag looks greyed out
      and its tooltip says "Write a review note first"; tick Mark as Under
      Review → badge "Under review", progress "Under review", a new event, a
      toast; Cancel appears → review
- [ ] Type a short note and press Resolve Flag → "Write at least 20 characters";
      type a full note and resolve → toast "Flag resolved successfully" with
      "Resolved by Dr Helen Adeyemi on … at …"; the card becomes read only with
      Resolved by and Resolved at → resolve
- [ ] As `support@careconnect.test` on SG-00042 → no Review and resolve card →
      permissions
- [ ] As `clinical@careconnect.test` → the Communication group lists only
      Safeguarding logs; `/communication/messages` is denied → permissions
- [ ] As `support@careconnect.test`, `/communication/messages` → Messages count
      5, Grace Okonkwo first ("2 hrs ago"), unread dots on Sola and Esther;
      right pane "Select a conversation" above a disabled composer → messaging
      list
- [ ] Unread tab shows two; Archived shows Musa Ibrahim; searching "supervisor"
      shows Regina and Janet → messaging list
- [ ] Open Sola → URL gets `?c=c-sola`, the unread dot clears, the thread shows
      under a weekday divider → thread
- [ ] Open Grace → typing dots under her name; type a message and press Enter →
      it appears as "You", "Just now", with the read tick; the composer clears;
      the row moves to the top → send
- [ ] Shift and Enter adds a line; Send with nothing typed → "Write a message
      first" → send
- [ ] Archive on Regina → toast, she leaves All and appears in Archived; the
      button reads Unarchive and restores her → archive
- [ ] Emoji, Attach and the microphone → "coming soon" toasts → composer
- [ ] Compose icon → New Message panel (about 640px, 20px title, rule under the
      header); suggested Regina, Sola, Grace; Send with no one chosen → "Choose
      a recipient"; search "kemi", choose Kemi Bankole, write, send → the panel
      closes, Kemi's new conversation opens, toast "Message sent" → new message
- [ ] As `readonly@careconnect.test` → no compose icon, no Archive, no composer
      → permissions
- [ ] Render `MessagesScreen` with no conversations (test) → "No conversation
      yet" with New Message; `SafeguardingScreen` with no flags → "No
      safeguarding flags yet" → empty states

## Value sourcing

- [ ] Overdue comes from the raised time plus 48 hours: move a stub flag's
      `raisedAt` inside 48 hours of `SAFEGUARDING_NOW` → its badge disappears
      and the banner count drops by one
- [ ] The Messages count is the conversations that are not archived: archive one
      → the count drops by one; unarchive → it returns
- [ ] Message times follow Africa/Lagos 24 hour time; the list shows "N hrs ago"
      under 24 hours, then the full date and time

## Commands

- [ ] `npx vitest run features/communication features/shell features/permissions --exclude ".claude/**"`
      → all pass
- [ ] `npx tsc --noEmit -p .` → no errors
- [ ] `yarn build` → `/communication/*` routes build

## Acceptance-criteria coverage

- Sidebar group: navigation steps · Safeguarding list and empty: list steps,
  empty states · Detail states, review, resolve: detail, review, resolve steps ·
  Messaging list, thread, composer, Archive, New Message: messaging steps ·
  Permissions: permissions steps
