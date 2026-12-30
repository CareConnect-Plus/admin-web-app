# 0018 · Regulatory & Compliance settings UI

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What the platform's regulatory defaults are, who may change them, and the rules
behind each field. Scope feature 33 (System configuration) plans one screen for
every platform setting, with FRD limits, a confirmation before each change and a
history per field. The Figma Regulatory & Compliance section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:119530`) instead designs its own Settings
page. No spec settles its limits, its save rules, or how tenants inherit the
values. The endpoints do not exist yet.

## Assumption built on

- One page, `/settings/regulatory-compliance`, last in the platform sidebar's
  Settings group. Platform portal only, because the Figma calls the values
  "platform-level" defaults that tenants inherit. The other Settings items keep
  their current names (the Figma's "System parameters" is not built here).
- Opening it needs `SYSTEM_CONFIGURATION.read`. Changing it needs
  `SYSTEM_CONFIGURATION.write`; without it the page shows the saved values as
  text, with no form controls.
- UI only. The starting values come from `features/settings/stubs/`, marked
  `// STUB:`. A save is kept on the page and lost on leaving it.
- The page opens in the Figma's first frame (Pending Confirmation, nothing
  chosen, retention 5, 3, 2 and 7 years). Saving leads to the other two.
- **Data residency** is optional to save. Ticking the box and saving records the
  region (Nigeria), the time and the signed in admin, and the badge turns to
  Confirmed. The badge follows the saved value, not the box. Saving other
  changes keeps the earlier record. Unticking and saving clears it.
- **Consent withdrawal** needs one choice. The cooling-off window shows only for
  Scheduled Deletion, starts at 30, and takes whole days from 1 to 365.
- **Data retention** takes whole years from 1 to 100 for each type.
- **Export format** needs at least one of CSV and PDF.
- Save Changes explains "No changes yet" until something changes. Cancel puts
  the last saved values back and stays on the page. Leaving with unsaved changes
  asks first.
- Inputs and buttons are 48px, as in the frame. Colours, type and the 24 hour
  time follow `docs/design.md`, which wins over the frame.
- Copy fixed from the Figma: "hosted and processed with Nigeria" reads "within
  Nigeria".

## Code area

- `app/(admin)/settings/regulatory-compliance/`, `features/settings/**` (the
  regulatory files)
- `features/shell/nav.ts`, `features/shell/components/Sidebar.tsx` (room for the
  long label), `features/permissions/routes.ts`
- `components/form/checkbox-field.tsx` (`bordered`),
  `components/patterns/page/section-card.tsx` (`badge`)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: Platform admins with `SYSTEM_CONFIGURATION.read` see Regulatory &
  Compliance under Settings and can open it. Nobody on the tenant portal can.
- AC-2: The page shows the four cards of the Figma, in two columns.
- AC-3: Confirming residency and saving shows Confirmed, the region, the time
  and the admin; until then the card shows Pending Confirmation and dashes.
- AC-4: The cooling-off window shows only for Scheduled Deletion.
- AC-5: A missing choice or an out of range number shows an error on its field
  and nothing saves.
- AC-6: Cancel restores the last saved values.
- AC-7: An admin without `SYSTEM_CONFIGURATION.write` sees the values and no
  controls.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect regulatory and compliance settings` to deliberate and ratify it.
Until then it stays flagged as an owed decision; it does not block marking the
feature `done`.
