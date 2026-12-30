# 0026 · Platform Communications UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How a Super Admin writes to tenants. The Figma section
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:121947`) draws two platform areas under
Communications: announcements sent to tenants, and the templates behind
automated emails. No scope feature or spec covers them. This is not the tenant
Communication module (spec 0015), which stays as it is.

## Assumption built on

### Access and routes

- Both areas are on the platform portal only, which is where Super Admins sign
  in. They need `SYSTEM_CONFIGURATION.read`, and every write needs
  `SYSTEM_CONFIGURATION.write`, as the API snapshot says. A custom platform role
  given those permissions would get in too, as on `/billing`.
- Routes are `/announcements`, `/announcements/[id]`, `/notification-templates`,
  `/notification-templates/new` and `/notification-templates/edit/[id]`. They
  stay clear of the tenant `/communication`.
- UI only. Data comes from `features/announcements/stubs/` and
  `features/notification-templates/stubs/`, marked `// STUB:`, in the shape of
  `/sys/announcements` and `/sys/notification-templates` in the API snapshot.
  Changes last until the page reloads.

### Announcements

- The table's timestamp is when the announcement was written.
- The cards count what the table holds, so they do not match the Figma, whose
  numbers disagree with its own rows.
- Schedule for Later asks for a day and a half hour slot, Lagos time, which the
  Figma does not draw. The moment must be in the future.
- Specific Plans and Specific Tenants each open a picker, also not drawn.
- Save as Draft needs only a title. The contract lists every field as required,
  so the backend must confirm it takes a part filled draft.
- Send Now sends at once with no second question, as drawn.
- Only drafts and scheduled announcements can be edited (`NOT_EDITABLE`), and
  only scheduled ones can be cancelled. Saving a scheduled one as a draft takes
  it off the schedule.
- Cancelled announcements show under All, because the Figma has no tab for them.
- The message is plain text. The Figma shows some bold words, but the contract
  takes a plain string.

### Notification templates

- The only merge fields are `{{organization_name}}` and `{{renewal_date}}`, as
  in the contract. Any other is refused on save. The Figma also spells the first
  one `organisation_name`, which the backend would refuse.
- The plus button puts a field at the cursor in the subject or the body,
  whichever was used last.
- The preview fills in "Bright Care" and "31 January 2027".
- A card shows the template's own name, and a line of text for its type.

### Both

- Filters are not drawn. Announcements filter by delivery and date written,
  templates by date updated.
- Title and body limits are guesses, marked `// ASSUMED:`.
- Sizes and spacing follow the Figma. Colours, badges, date format and the
  confirm dialog follow `docs/design.md`, so Scheduled is `info`, not orange.
  People show initials, because the contract has no photo.
- Taken as slips in the Figma: the "Tenant information" card title, "Enter visit
  duration cap" on Delivery Method, "Page 1 of 10", a detail header and "Created
  by" that name different people, and a "Template detail" breadcrumb with no
  such page.

## Code area

- `app/(admin)/announcements/`, `app/(admin)/notification-templates/`
- `features/announcements/**`, `features/notification-templates/**`
- `features/shell/nav.ts`, `features/shell/icons.tsx`,
  `features/permissions/routes.ts`
- `components/patterns/side-sheet.tsx`: an optional `returnFocusTo`

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A platform admin with `SYSTEM_CONFIGURATION.read` sees Communications in
  the sidebar and can open both areas. Nobody on the tenant portal can.
- AC-2: Announcements shows the totals, then each announcement, ten to a page,
  under All, Sent, Scheduled and Draft tabs.
- AC-3: Compose Announcement sends now, schedules for later or saves a draft,
  and explains any missing or wrong value.
- AC-4: An announcement's page shows its message, audience, delivery and status.
- AC-5: A scheduled announcement can be edited, or cancelled after a question. A
  sent or cancelled one offers neither.
- AC-6: Notification Templates shows each template with Preview and Edit, under
  one tab for each type.
- AC-7: Creating or editing a template refuses an unknown merge field.
- AC-8: Preview shows the email with sample tenant data in place of the fields.
- AC-9: Without `SYSTEM_CONFIGURATION.write`, no write control shows, and the
  create and edit pages do not open.
- AC-10: With no records, each area shows its Figma empty state.
- Sending the emails and the in app messages is not covered.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect platform communications` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
