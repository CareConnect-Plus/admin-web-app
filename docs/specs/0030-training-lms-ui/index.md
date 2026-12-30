# 0030 · Training & LMS UI screens

**Status**: Assumed **Date**: 2026-12-30 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

How an organisation creates training courses, assigns them to staff types and
tracks who has completed them. No scope row and no spec covers it. The Figma
section (`HlaydYbHqVVzmZTPkusjmm`, node `4458:37922`) draws the screens. The
training endpoints do not exist yet, so the data and the rules behind each
action are not settled.

## Assumption built on

- The tenant sidebar's empty Training & Competency entry becomes the Figma's
  Training & LMS group, with LMS course (`/training/courses`) and Training
  matrix (`/training/matrix`). `/training` opens the first.
- Tenant portal only. Reading needs `TRAINING_LMS.read`. Creating, editing,
  publishing, archiving and sending reminders need `TRAINING_LMS.write`. The
  built in Tenant Admin has both. A custom tenant role given them gets in too,
  as on every other tenant page.
- UI only. Data comes from `features/training/stubs/`, marked `// STUB:`.
  Changes last until the page reloads. A chosen file is never sent anywhere: its
  progress is simulated, and it fails only when the browser is offline.
- Figures are counted from the rows, so they always agree with the lists.
- A course is Draft, Active or Archived. Create Course makes it Active. Save as
  Draft needs only a name, and takes the place of Cancel once something is
  typed, as the Figma frames show. A draft can be published once it is complete.
- Archiving hides a course from new assignments and can be undone (Restore, not
  drawn in the Figma).
- A course needs a name, a description, a recertification validity, a staff type
  and one content type. Each chosen content type needs its file, or for an
  assessment a title, a pass mark (1 to 100), attempts (1 to 10) and a question.
- Validity is 6, 12, 24 or 36 months. Staff types are the four in the Figma.
  Choosing all four shows as "All staff types".
- Question types are Single Choice and Multiple Choice. The Figma names only the
  first. A question has two to four options.
- Compliance is completed courses over required ones. Expiring and overdue
  courses do not count as completed, as in the Figma's card for Mary Adekunle.
- The reminder card shows only when a carer has an overdue or expiring course.
- Buttons are not greyed out while a form is incomplete. They explain what is
  missing (`docs/design.md`).
- Taken as slips in the Figma: a course's subtitle that repeats a carer's
  compliance line, the "Enter email address" placeholder on the description, one
  carer with 5 courses on one frame and 6 on another, a 100% bar beside "4 of
  5", "Published by" on a created entry, and an Active assessment on a draft.
- Sizes and spacing follow the Figma. Colours, badge tones and the date format
  follow `docs/design.md`.

## Code area

- `features/training/**`, `app/(admin)/training/**`
- `features/shell/nav.ts` and `features/shell/icons.tsx` (the group, its icon)
- `features/permissions/routes.ts` (the `/training` entries)
- `components/patterns/page/metric-card.tsx` (a `unit` after the figure)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A tenant admin with `TRAINING_LMS.read` sees both pages. Nobody on the
  platform portal can.
- AC-2: The course list shows three figures and the courses, five to a page,
  with status tabs and filters kept in the URL.
- AC-3: Creating a course checks every field, then puts the course first in the
  list and confirms with a toast. Save as Draft needs only a name.
- AC-4: Choosing a content type shows its module. A file of the wrong type or
  size is refused. A failed upload can be tried again or removed.
- AC-5: Assessment questions can be added, edited and deleted in the side sheet.
- AC-6: A course page shows its details, materials, staff types, assessment and
  audit log, with Edit, Publish, Archive and Restore for its status.
- AC-7: The matrix shows four figures and a card for each carer, with tabs and a
  staff type filter, and exports what is showing.
- AC-8: A carer's page shows their compliance, transcripts and audit log, and
  sends a reminder by email, in app push or both.
- AC-9: Without `TRAINING_LMS.write`, no action shows.
- AC-10: With no rows, the Figma empty states show.
- AC-11: An unknown course or carer shows the not found page.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect training and LMS` to deliberate and ratify it. Until then it stays
flagged as an owed decision; it does not block marking the feature `done`.
