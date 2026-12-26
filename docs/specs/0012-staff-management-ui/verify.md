# 0012 · Staff management UI: verify steps

These are the steps for checking the Staff Management screens by hand. All data
is stubbed (look for `// STUB:`), so changes only last until you reload the
page.

## Before you start

1. Sign in as a Tenant Admin. Staff Management should show in the sidebar,
   between Reports and Settings, with Staff and Staff types under it.
2. If you want to check that permissions hide things, sign in as a KYC Officer
   too. That role can view every staff page, but sees no Add, Edit or More
   actions buttons.

## Staff list (`/staff`)

1. You see three metrics: Total staff, Active and Pending Verification.
2. Switch between the All, Carer and Supervisor tabs. The table filters, and the
   address bar keeps the tab.
3. Open Filters. Try status, date added, pay band and staff type, then clear
   them.
4. Click a name. It opens that person's profile.
5. Click Add Staff. Leave every field empty and submit: each field shows an
   error.
6. Pick the role Carer. Staff Type, Assign Supervisor, Pay Band and Employment
   Start Date appear. Pick Finance Manager: they go away.
7. Fill in a Carer and submit. You get the toast "Staff added successfully", and
   the new person shows as Invited at the top of the list.

## Staff profile (`/staff/staff-00124`)

1. The header shows the name, a Pending Verification badge, the staff code, type
   and email, plus Edit and a menu button.
2. The Overview tab shows personal information, employment details (with the
   assigned supervisor), masked NIN and BVN, and the profile audit log.
3. Open Competencies, then Certificates. Nothing is selected at first. Click a
   card to see its details and audit log.
4. Open Wallets & Payouts. Check the wallet figures, transactions, payout
   configuration and bank details. Edit bank details: type a 10 digit account
   number, and the account name appears after a moment.
5. Click Edit, change the pay band and save. The page updates, and a new entry
   shows in the audit log.
6. In the menu, choose Suspend. Choose a reason and submit. The badge changes to
   Suspended, and the menu now offers Reinstate and Deactivate.
7. Open `/staff/staff-00110` (Gbemi Olatunde, Invited). The menu offers Resend
   Invitation and Cancel Invitation. Cancelling sends you back to the list.
8. Open `/staff/not-a-real-id`. You see the not found page.

## Staff types (`/staff/types`)

1. You see three metrics and a grid of cards, three across on a wide screen.
2. The Active and Archived tabs filter the cards. Care Assistant is the only
   archived one.
3. Click Add Staff Type. Submit it empty: name, description, pay band and
   competencies each show an error.
4. Type "Senior Carer" as the name. You see "A staff type with this name already
   exists".
5. Fill in a new type and submit. The toast "Staff type created" shows, and the
   new card appears first.

## Staff type detail (`/staff/types/type-junior-carer`)

1. You see the pay band overview, rate history, assigned staff and the earnings
   policy example.
2. Click Edit, change the description and save. The page updates.
3. Click Archive and confirm. The badge changes to Archived and the button
   becomes Restore.

## Known differences from the Figma

- Badge and band colours use the design system tones, not the Figma swatches.
- Money shows kobo (₦2,000.00) and dates use the app format (7 Dec 2024).
- The Edit dialog is titled "Edit Staff" with "Save Changes".
- On the staff type detail, labels copied from pay bands in Figma now say
  "Linked pay bands" and "assigned to this staff type".
