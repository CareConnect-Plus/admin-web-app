# Verify: Staff management · spec 0012 · updated 2027-01-02

Use the mocks for most steps (`NEXT_PUBLIC_API_REAL=` left empty). Sign in with
any email for an admin who may do everything, `kyc@careconnect.test` for someone
who may read and write but not configure, and `readonly@careconnect.test` for a
reader. The last section needs the live API and a tenant login.

## UI / manual

### Lists and states

- [ ] Open `/staff` and `/staff/types` as a tenant admin. Both open from the
      menu. On the platform portal neither shows → AC-1
- [ ] Change tab, filters and page, then reload. The view stays. Search, and the
      text is not in the URL → AC-2, AC-7
- [ ] The figures do not change when you filter → AC-2, AC-7
- [ ] Combine a tab, a status, a type, a band and a date range. All of them
      apply. The type and band choices are the active ones → AC-7
- [ ] Search for something that is not there, open `/staff/unknown`, and go
      offline then return to the tab. Each has its own state, and a failed
      refresh keeps the page → AC-3
- [ ] As the reader, no page has a write control. As the KYC admin, staff
      controls show and staff type controls do not → AC-4

### Adding and editing

- [ ] Add a carer with type Senior Carer. The one band fills in, the form says a
      supervisor can come later, and you stay on the list. The profile says Not
      assigned → AC-8, AC-9
- [ ] Choose Junior Carer. The form says it has no band that can be used → AC-9
- [ ] Add someone with `chidi.okonkwo.3@example.com`. The message shows beside
      the email → AC-10
- [ ] Edit Esther Taiwo. Email and role are locked. Her archived Starter Band
      stays a choice until you change the type → AC-9, AC-11
- [ ] Open Edit in two windows and save in both. The second asks first → AC-6

### Profile and status

- [ ] Open a profile. Missing values say Not recorded, NIN and BVN are masked,
      and the log is newest first → AC-12
- [ ] Open Ada Nnaji (expires soon) and Tobi Lawal (expired). Resend, then
      cancel. Cancelling takes you to the list → AC-13
- [ ] Suspend Esther Taiwo for today. The page shows Suspended, the reason and
      visits to reassign. The link opens the visits list on Upcoming, for her
      only, with a filter you can remove → AC-14, AC-18
- [ ] Choose Other with no details, then a past date. Neither can be sent →
      AC-14
- [ ] Deactivate someone. A second step names them. Close it and nothing was
      sent → AC-15
- [ ] Schedule a suspension for next week. The status stays and the banner gives
      the date and reason. Cancel it from the banner → AC-16
- [ ] Open Femi Adeyemi (suspended, with a scheduled deactivation). The banner
      has no Cancel button, the page points to the activity log for the earlier
      reason, and Reinstate says what it also cancels → AC-16
- [ ] Suspend Sarah Eze the carer. The form stays open, says she is on a visit
      and links to her visits → AC-17
- [ ] Act on one person from two windows. The second shows the newest record and
      sends nothing → AC-5

### Tabs

- [ ] Competencies marks the required one, and shows dates and details → AC-19
- [ ] Certificates shows review status, Expired, file name and size, and says
      files cannot be opened → AC-20
- [ ] Wallet of Esther Taiwo: five balances, newest payout first, and a failure
      reason. The bank account cannot be edited → AC-21
- [ ] Wallet of Grace Okonkwo: no bank account, and no frequency control →
      AC-21, AC-22
- [ ] Wallet of Sola Akinwale the carer: the account is not verified yet, and
      the frequency can still change → AC-22
- [ ] Add `?tab=wallet` to a supervisor's page. The Overview shows → AC-21

### Staff types

- [ ] The list has three figures, three tabs, a search box and cards. A type's
      page has bands with rates, competencies, staff and a log → AC-23
- [ ] Create a type. Type competencies with Enter and with Add, and leave one in
      the box. All are saved. A used name shows beside the name → AC-24
- [ ] Rename Junior Carer. Its archived Starter Band stays linked → AC-24
- [ ] Archive a type. The question gives the number who keep it and says it
      cannot be undone here. Afterwards it is read only and is not offered when
      adding staff → AC-25

### Live API (needs a tenant login, before release)

- [ ] Try every page and save against the real API, and note each word or
      permission it refuses → AC-1 to AC-25
- [ ] Settle the questions in the spec's Follow up list

## Commands

- [ ] `npx vitest run features/staff features/visits/components/VisitScreens.test.tsx`
      passes
- [ ] `npx tsc --noEmit` and `npx eslint features/staff` are clean
- [ ] `node scripts/check-contrast.mjs` passes
- [ ] `yarn build` passes

## Acceptance-criteria coverage

| Criteria       | Steps above        | Tests                                                           |
| -------------- | ------------------ | --------------------------------------------------------------- |
| AC-1           | Lists and states   | Manual                                                          |
| AC-2 to AC-4   | Lists and states   | `StaffScreen`, `StaffDetailScreen`, `StaffTypes`                |
| AC-5           | Profile and status | `StaffDetailScreen`                                             |
| AC-6           | Adding and editing | `StaffDetailScreen`, `StaffTypes`, `StaffScreen`                |
| AC-7 to AC-10  | Lists, Adding      | `StaffScreen`, `StaffDetailScreen` (resend)                     |
| AC-11 to AC-18 | Profile and status | `StaffDetailScreen`, `useStaffStatusController`, `VisitScreens` |
| AC-19 to AC-22 | Tabs               | `StaffDetailScreen`                                             |
| AC-23 to AC-25 | Staff types        | `StaffTypes`                                                    |
