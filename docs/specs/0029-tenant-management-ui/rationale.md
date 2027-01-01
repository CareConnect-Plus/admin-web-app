# 0029. Tenant Management: the reasoning

Build details are in [index.md](index.md).

## Context

Tenant Management was built before anyone designed it. Oluwaseun Jayeoba
authorized that on 2026-12-30, first on stub data. It was connected to the real
API on 2027-01-01. The spec recorded assumptions and said a proper decision was
still owed.

A tenant is a whole care organisation. One wrong save here can take a feature
away from every carer in it, stop it adding patients, move a renewal date that
decides what it pays, or end its access for good. The built screens save all of
these at once, with little warning.

Three gaps make that worse. The API has no version check on a save, so the last
of two admins silently wins. It has no repeat protection on a payment, so
sending one twice moves the renewal date twice. And it can do things the Figma
never drew: change a plan, record a payment and search.

The screens hold the names, emails and phone numbers of each organisation's
contact, covered by the Nigeria Data Protection Act. There is one developer and
a deadline at the end of January 2027.

## Options considered

### Option 1: Ratify it exactly as built

Accept the screens and raise every gap with the backend.

**Pros**:

- No more work, and the screens stay close to the design.

**Cons**:

- A tenant can never change plan, and payments have no screen at all.
- Two admins can overwrite each other, and lost features come as a surprise.

### Option 2: Keep it, add the missing actions and the safety pieces

Keep the structure. Add plan changes, payments and search, and check before the
saves that can hurt a tenant.

**Pros**:

- Covers the real risks now, in small steps that can each ship alone.
- Reuses patterns People & Care already has.

**Cons**:

- The checks narrow the risk but cannot close it. Only the server can.
- Differs from the Figma in several places.

### Option 3: Wait for the backend to make saves safe

Hold plan changes and payments until the API has version checks and repeat
protection.

**Pros**:

- The only way to be certain about a double payment or an overwritten save.

**Cons**:

- No date for that work, so it would likely miss the deadline. Edits would stay
  unprotected meanwhile.

## Rationale

Option 2 fits what exists. The endpoints are there, few admins use these screens
at once, and the remaining risk is a short gap between a check and a save.
Option 3 stays the goal, so both server changes are in the follow up list.

Oluwaseun Jayeoba made these choices on 2027-01-01:

- **Deactivating also asks for the tenant's name.** It cannot be undone. The
  typed name joins the Figma's form, so there is one dialog and not two.
- **Check before saving, then ask.** The other way was letting the last save
  win. People & Care already works like this.
- **Plans change in the configuration panel.** Limits go back to the new plan's,
  so an old exception does not follow a tenant by accident.
- **Limits may go below current use.** The API allows it and there can be good
  reasons, so the screen warns and does not block.
- **Payments can be recorded for every tenant**, suspended ones included. Paying
  is often how a suspension ends, but reactivating stays a separate step.
- **After a lost answer, read again and show.** Sending again could bill twice.
- **Admin passwords stay out for good.** An admin should never know another
  person's password. Sending the invitation again is the better tool, and needs
  an endpoint.
- **The API's required fields are enough when editing**, so an old record with
  gaps can still be corrected. A filled field cannot be cleared.
- **A deactivated tenant is read only.** Editing it served no purpose.
- **Provisioning is hidden without plan access.** A form that can never be sent
  helps nobody.
- **The carer limit stays hidden.** The suggestion was to show it, because a
  plan change alters it unseen. Warning when it falls below use covers the worst
  case.

Settled while writing:

- **A limit equal to the plan's is not sent.** The tenant then keeps following
  its plan. The other way was to send what the field shows, which would freeze
  today's number on the tenant.
- **A failed check before saving stops the save.** Carrying on would skip the
  protection exactly when the connection is poor.
- **A server error on a payment is treated like a lost answer.** The server may
  have recorded it before failing.
- **`allOf` joins the permission check.** Provisioning is the first page that
  needs two permissions, and today a check can only say "at least one".

Added after a cross check by another model on 2027-01-01:

- **Save anyway sends only this admin's changes.** Sending the whole form could
  put back an old renewal date and undo a payment.
- **Only Reload after someone else changes the plan.** Oluwaseun Jayeoba chose
  this. Limits typed for the old plan may make no sense on the new one.
- **Extend Renewal checks first too.** It sends a fixed date, so an old page
  could move a renewal backwards.
- **A tick is needed after a lost payment answer.** The server may finish late,
  so reading again at once does not prove that nothing was recorded.
- **The payment dialog keeps the dates it opened with.** A refresh in the
  background would otherwise hide another admin's payment.
- **The real API is a release gate.** Payments, plan limits and repeated
  provisioning rest on answers the contract does not give.
