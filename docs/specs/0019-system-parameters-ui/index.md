# 0019 · System Parameters UI screen

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

Which platform settings exist, who may change them, their allowed ranges, and
what happens on save. Scope feature 33 (system configuration) asks for a last
modified date and admin, a confirmation before each change, and a history for
each field. The Figma System Parameters section (`HlaydYbHqVVzmZTPkusjmm`, node
`4604:119798`) draws none of these: it is one form with ten values and one Save
button. No spec settles which is right. The endpoints do not exist yet.

## Assumption built on

- The Figma section is the model: one page, `/settings/system-parameters`, with
  five cards and ten whole number values. Its two frames are the same form, with
  Save greyed out until something changes.
- Platform portal only, since the values apply to every tenant. The page needs
  `SYSTEM_CONFIGURATION.read`; editing needs `SYSTEM_CONFIGURATION.write`. An
  admin with read alone sees the values with no form or buttons.
- "System parameters" joins the platform Settings group after Sessions. The rest
  of the Figma sidebar is not part of this work.
- UI only. The values come from `features/settings/stubs/`, marked `// STUB:`.
  Saving waits, shows a toast, and lasts until you leave the page.
- Every value is a whole number, 1 or more, and L1 < L2 < L3 (the Figma's own
  rule). No upper limits are checked: the FRD ranges are not recorded in the
  repo. Boxes take five digits at most.
- Cancel puts the last saved values back and stays on the page. Leaving with
  unsaved changes asks first.
- "Default policy" is fixed text, not a reading of the values above it.
- Positions, widths and the 48px inputs and buttons follow the Figma. Colours,
  type and line heights follow `docs/design.md`.

## Code area

- `app/(admin)/settings/system-parameters/`, `features/settings/**`
- `features/shell/nav.ts`, `features/permissions/routes.ts`

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: The platform Settings group shows System parameters to admins with
  `SYSTEM_CONFIGURATION.read`; a tenant admin cannot open the page.
- AC-2: The page shows the five Figma cards, ten values with their units, and
  the two notes.
- AC-3: Save is greyed out with "No changes yet" until a value changes, and
  again after a save. Cancel restores the last saved values.
- AC-4: An empty, zero, decimal or non number value shows an error on its field
  and does not save.
- AC-5: A tier not longer than the one below it shows an error and does not
  save.
- AC-6: Leaving with unsaved changes asks before discarding them.
- AC-7: An admin without `SYSTEM_CONFIGURATION.write` sees the values only.
- Scope feature 33's last modified details, confirmation wording, field history
  and upper limits are not covered here.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect system configuration` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
