# Changelog

All notable changes to this project are documented in this file. The format is
based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this
project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Role management on both portals (see spec 0007). Admins who may configure
  access can list, create, edit, activate, deactivate and delete roles at
  `/roles`, `/roles/new`, `/roles/{id}` and `/roles/edit/{id}`.
- The role list has stat cards (Total Roles, Assigned Users, Active Roles), All,
  Active and Inactive tabs, a search that runs on Enter, nine cards per page
  with admin avatars, and loading, empty, no results and error states.
- Role details show the role information, the permission matrix, a dialog
  listing the admins assigned, a status switch and Delete.
- Create and edit forms build a role from a Read, Write and Configure matrix.
  Write or Configure ticks Read, and unticking Read clears the row. Saving with
  nothing ticked shows "Please select at least one permission before saving.",
  and a save is refused until the permission list has loaded.
- Leaving a form with unsaved changes (Cancel, a link, reload or closing the
  tab) asks first.
- Deactivating a role that admins hold warns first. Deleting a role that is
  still assigned is blocked and shows how many users hold it.
- Built in roles keep Edit, Delete and the status switch visible but blocked,
  with the reason "Built in roles cannot be changed".
- Changing your own role in a way that removes your access to Roles warns first.
  After any change to your own role, your permissions refresh at once, so the
  sidebar and the route guard follow.
- Admins with read only access can open the role pages but see no write
  controls, and are sent home from the create and edit pages.
- Mock handlers for every roles endpoint, plus two sign in fixtures for trying
  it in mock mode: `access@careconnect.test` (holds the editable Access Admin
  role) and `viewer@careconnect.test` (read only).
- `Avatar` and `AvatarStack` components, with an initials fallback.

### Changed

- `PageHeader` takes a `titleAddon` (such as a status badge beside the title),
  and breadcrumb items can show an icon in place of their label while keeping
  the label for screen readers.
- `Switch` takes `ariaDisabled`, which blocks changes but keeps the switch
  focusable so a `DisabledReason` tooltip can explain why.
- `BlockingDialog` takes an `icon` to replace the default ban sign.
- `MetricCard` shows "–" (read as "Not available") when its value is missing,
  instead of 0.
- `Pagination` can stay visible with a single page (`alwaysShow`), and
  `NoResults` takes a custom `clearLabel`.
- Table filters gain a free text search kept in the URL.
- Every `Button` now shows the pointer cursor, except while disabled or busy.
