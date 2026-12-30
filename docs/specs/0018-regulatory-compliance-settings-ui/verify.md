# Verify: Regulatory & Compliance settings UI · spec 0018 · updated 2026-12-30

_Steps derived from spec 0018 acceptance criteria. `/check verify` runs these;
`/test` locks the durable ones. On a mock server, sign in at `/platform/sign-in`
as `platform@careconnect.test` (every permission), or as
`auditor@careconnect.test` for the read only steps. A save is lost when you
leave or reload the page, so reload to start again._

## UI / manual

- [ ] Open the sidebar → Settings ends with "Regulatory & Compliance", shown in
      full, and it opens `/settings/regulatory-compliance` → AC-1
- [ ] Sign in at `/sign-in` as any other `@careconnect.test` email (Tenant
      Admin) → no Regulatory & Compliance item, and opening the URL sends you
      away → AC-1
- [ ] Compare with Figma `4604:119531` at 1440px → Data Residency and Data
      Retention on the left, Consent Withdrawal Handling and NDPR Audit Export
      Format on the right, retention 5, 3, 2 and 7 years → AC-2
- [ ] At 1024px → still two columns, no sideways scroll → AC-2
- [ ] On first load → "Pending Confirmation", and dashes for Hosting region,
      Last verified and Verified by → AC-3
- [ ] Tick the residency box without saving → the badge still says Pending
      Confirmation → AC-3
- [ ] Choose Immediate Anonymization, tick CSV, Save Changes → a "Regulatory
      settings updated" toast, "Confirmed", region Nigeria, the current time and
      the signed in admin's name → AC-3
- [ ] With the computer set to another timezone, confirm and save again → Last
      verified shows Lagos time, 24 hour → AC-3
- [ ] After confirming, change only Audit Logs and save → Last verified and
      Verified by do not change → AC-3
- [ ] Untick the residency box and save → back to Pending Confirmation and
      dashes → AC-3
- [ ] Choose Scheduled Deletion → "Cooling-off window" appears with 30 days;
      choose Immediate Anonymization → it goes → AC-4
- [ ] On a fresh load, change one retention value and save → "Choose a default
      action" and "Select at least one export format" show, focus moves to the
      first error, nothing saves → AC-5
- [ ] Try 0, 101, 2.5 and empty in a retention field, then 0 and 366 in the
      cooling-off window → an error on that field each time → AC-5
- [ ] Type 0 in the cooling-off window, switch to Immediate Anonymization, fill
      the rest and save → it saves; the hidden field does not block → AC-5
- [ ] Change several fields, Cancel → the last saved values return, and you stay
      on the page → AC-6
- [ ] With no changes → Save Changes looks disabled and says "No changes yet" on
      hover and keyboard focus → AC-6
- [ ] With unsaved changes, click Sessions in the sidebar → "Discard changes?"
      asks first; reloading shows the browser's own prompt → AC-6
- [ ] As `auditor@careconnect.test` → the saved values as text, with no inputs,
      checkboxes, radios or buttons in the page → AC-7
- [ ] Use only the keyboard → every field is reachable, arrow keys move between
      the two consent actions, and a focused card shows an outline → AC-2

## Commands

- [ ] `npx vitest run features/settings/components/regulatory` → all pass →
      AC-1, AC-3 to AC-7
- [ ] `npx vitest run features/permissions features/shell` → all pass → AC-1
- [ ] `npx tsc --noEmit` and `yarn lint` → clean
- [ ] `yarn build` → `/settings/regulatory-compliance` is in the route list

## Acceptance-criteria coverage

- AC-1 sidebar, tenant and command steps · AC-2 the 1440px, 1024px and keyboard
  steps · AC-3 first load, tick, save, timezone, re-save and untick steps · AC-4
  Scheduled Deletion step · AC-5 the three error steps · AC-6 Cancel, no changes
  and discard steps · AC-7 auditor step

## Not checked yet

- The limits (1 to 100 years, 1 to 365 days), the required fields and clearing a
  confirmation are assumptions until `/architect` ratifies spec 0018.
- Saving for real, and tenants inheriting the values, need the endpoints.
