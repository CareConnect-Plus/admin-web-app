# Verify: System configuration · spec 0019 · updated 2027-01-02

_Steps derived from spec 0019 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones._

On the mock API, sign in at `/platform/sign-in` as `platform@careconnect.test`
and open `/settings/system-parameters`. Steps under **Live API** need a real
Super Admin login.

## UI / manual

- [ ] Open the page as a Super Admin → five cards, ten values with units, the
      signed in admin count (18 + 124 = 142 on the mock) and the fixed "Default
      policy" note → AC-1, AC-2
- [ ] Sign in on the tenant portal and open the same address → no access → AC-1
- [ ] Have the API leave out one value → an empty box for an editor, "Not
      provided" for a reader, and no save until it is filled in → AC-3
- [ ] Type 61 in Dashboard Refresh Interval and save → an error on that field,
      nothing sent → AC-4
- [ ] Set L1 to 8 while L2 is 8, and save → the error shows on L2 → AC-5
- [ ] Change nothing → Save is greyed out with "No changes yet". Change a value,
      then Cancel → the saved value is back. Change one and leave → asked first
      → AC-6
- [ ] Change two values and save → the question lists only those two, in page
      order, with the server's value, the new value and the right unit, and says
      "within 20 seconds". Confirm and reload → both are saved → AC-2, AC-7
- [ ] Press Cancel, then the close button, then Escape on the question → nothing
      is sent and what you typed stays → AC-7
- [ ] Shorten each session timeout → the sign out warning. Lengthen it → no
      warning → AC-8
- [ ] Shorten the grace period, then set it to 0 → a different warning each
      time, never both → AC-8
- [ ] Have a colleague save before you do, then choose "Save anyway" → the list
      also shows their change being put back → AC-9
- [ ] Have a colleague save while the question is open, then confirm → nothing
      is sent and you are asked again with the new values → AC-9
- [ ] Make the read fail, before the question and again after confirming →
      "Nothing was saved", nothing sent → AC-9
- [ ] Lose the answer to a save that went through, then press Save again → no
      question, no second send, and it says saved → AC-10
- [ ] Have the server refuse a value → its own message above the buttons, what
      you typed stays → AC-11
- [ ] Change a value elsewhere and refocus the window → it shows at once, but
      never over what is being typed → AC-12
- [ ] Sign in as `auditor@careconnect.test` → values only, no controls. Lose
      access while the page is open → the values are hidden → AC-13
- [ ] Until the filter is confirmed → no "View change history" link anywhere on
      the page → AC-14
- [ ] Use a screen reader on the question → the list and the warnings are read
      out, and focus starts on Cancel → AC-7

## Live API

- [ ] All ten live values are present. If one is missing, save nothing and ask
      the product owner → AC-15
- [ ] Change only Dashboard Refresh Interval by 1 minute, save, then put it back
      → both saves work → AC-15
- [ ] Find that change in the Audit Log and note its event and entity → the
      source of the link's filter → AC-14, AC-15
- [ ] Once built, open "View change history" → only changes to these settings;
      hidden without `PLATFORM_MONITORING.read` → AC-14

## Commands

- [ ] `npx vitest run features/settings hooks components/patterns/dialogs lib/limits.test.ts`
      → all pass → AC-2 to AC-13
- [ ] `npx tsc --noEmit` → no errors

## Acceptance criteria coverage

- AC-1 to AC-13: covered under UI / manual.
- AC-14: not built yet. Only the missing link can be checked today.
- AC-15: covered under Live API.
