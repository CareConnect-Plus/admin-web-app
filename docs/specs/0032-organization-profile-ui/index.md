# 0032 · Organization profile UI screen (tenant portal)

**Status**: Assumed **Date**: 2026-12-31 **Authorized by**: Oluwaseun Jayeoba,
during /develop

## Owed decision

What an organisation's own profile page shows, where its data comes from, and
how its photo is stored and changed. No scope row and no spec covers it. The
Figma section (`HlaydYbHqVVzmZTPkusjmm`, node `4642:159139`) draws one page,
twice. `GET /tenant/organization` exists but only returns the name, plan and
limits. It has no type, subdomain, contact, usage or photo, and nothing changes
a photo.

## Assumption built on

- The page is `/settings` on the tenant portal, opened from Organization profile
  in the organisation menu. It needs `SYSTEM_CONFIGURATION.read`, as before.
- The platform portal keeps its placeholder at the same address. No platform
  menu links to it.
- UI only. Data comes from `features/settings/stubs/organizationProfile.ts`,
  marked `// STUB:`. It uses the same fields as a tenant on the platform side.
- Everything is read only except the photo. The Figma draws no edit button.
- Changing the photo needs `SYSTEM_CONFIGURATION.write`. Without it, Delete and
  Update are hidden.
- Update opens the file picker and saves at once. It takes a JPG, PNG or WebP up
  to 2MB. The Figma states no limits.
- Delete asks first (not drawn). With no photo, the initials show and only
  Upload is offered (not drawn).
- A photo change lasts until you leave the page. It does not reach the
  organisation card in the sidebar, which still shows initials.
- On this page the header shows "Organization Profile" with the user icon, as
  the Figma draws it. The other tenant settings pages still say "Settings" (spec
  0004 AC-12).
- Taken as slips in the Figma: "Fullame" for Full name, and two spaces in the
  organisation name.
- Kept as drawn: the supporting line mentions compliance settings, though the
  page shows none.
- Sizes and spacing follow the Figma. Colours, the badge and the page title
  follow `docs/design.md`.

## Code area

- `features/settings/components/organization/`,
  `features/settings/stubs/organizationProfile.ts`,
  `app/(admin)/settings/page.tsx`
- `features/tenants/components/OperationalMetrics.tsx` (moved out of
  `OverviewTab.tsx`, now shared)
- `features/shell/` (the header's label on this page)

## Requirements

Seeds only, to be replaced when `/architect` designs the feature:

- AC-1: A tenant admin with `SYSTEM_CONFIGURATION.read` opens the page from the
  organisation menu and sees the organisation's details, usage and primary
  contact.
- AC-2: The header names the page on `/settings` only.
- AC-3: Remaining slots and seats, and the change since yesterday, are worked
  out from the figures.
- AC-4: Choosing a valid image replaces the photo and confirms with a toast. A
  wrong type or a file over 2MB is refused with a message, and the photo stays.
- AC-5: Deleting the photo asks first, then shows the initials.
- AC-6: Without `SYSTEM_CONFIGURATION.write`, no photo action shows.
- AC-7: The platform portal still shows the placeholder.

## Ratify

This decision was recorded by /develop, not deliberated. Run
`/architect organization profile` to deliberate and ratify it. Until then it
stays flagged as an owed decision; it does not block marking the feature `done`.
