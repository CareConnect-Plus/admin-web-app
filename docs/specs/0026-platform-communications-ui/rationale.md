# 0026. Platform communications: the reasoning

Build details are in [index.md](index.md).

## Context

Both areas were built before anyone designed them. Oluwaseun Jayeoba authorized
that on 2026-12-30, on stub data. They were connected to the API on 2027-01-02
and tried on the mock only. The Figma (`HlaydYbHqVVzmZTPkusjmm`, node
`4604:121947`) draws both under Communications. The FRD scope has no row for
them. The tenant Communication module (spec 0015) is a separate thing and stays
as it is.

An announcement goes to every active admin of the chosen organisations, by
email, in the app, or both. Nobody can take it back. The built form sent it on
one click, and after a lost answer a second click could send it twice.

Templates have a rule that the Figma does not show. The contract says the newest
template of a type is used, and without one that email is not sent. So a second
Suspension template quietly replaces the first, and a type with no template
means tenants are suspended or expire with no email. The built page showed
neither. The API sends no "in use" flag and no created date, and it cannot
delete a template.

There is one developer and a deadline at the end of January 2027, so work that
waits for the backend is a risk.

## Options considered

### Option 1: Ratify it exactly as built

Keep the connected pages and change nothing.

**Pros**:

- No more work, and true to the Figma.

**Cons**:

- One wrong click reaches every tenant.
- An admin can change or stop an email without knowing.

### Option 2: Keep the built design and close its gaps

Keep the pages, and add questions, notes and a badge where an action reaches
tenants.

**Pros**:

- Fixes the real risks in the frontend alone.
- Every addition uses dialogs and checks the app already has.

**Cons**:

- Leaves the Figma in a few places.
- The badge rests on one rule that is not confirmed.

### Option 3: One template for each type

Drop the list, and give each type a single template that is always edited in
place.

**Pros**:

- There is never a doubt about which one is live.

**Cons**:

- The API allows many, so old ones could still exist with no way to show them.
- No spare version to prepare ahead of time.
- Redraws a page the Figma already settles.

## Rationale

Option 2 fits the facts. The harm is in messages that cannot be taken back and
in emails that change or stop without a sign. Both can be fixed in the browser
now, with one developer and weeks to go. Option 1 leaves that harm in place.
Option 3 is simpler to think about, but it fights the API and cannot delete what
is already there.

Smaller calls, and what came second:

- **Ask on every Send Now**, not only for All Tenants. One wrong plan can still
  reach many tenants.
- **No question when scheduling.** A scheduled message can still be cancelled.
- **Badge from the last updated time**, switched off until the backend confirms
  it. Shipping it at once was second, but it could name the wrong template. What
  is true under either meaning ships now.
- **Remember a lost save after the form closes.** Keeping it only while the form
  is open was second, but the page tells the admin to go and check, which closes
  the form.
- **Scheduling is guarded like sending.** A schedule that is saved twice also
  reaches tenants twice.
- **No badge on a tie.** A wrong badge is worse than none.
- **Ask about a template only when the live email switches.** A question on
  every save would soon be clicked through.
- **Look for a repeat by content.** Comparing by time was second, but the
  browser's clock and the server's can differ.
- **Keep the delivery and date filters.** Removing them, as Subscription
  Renewals did, was second. The list grows slowly enough for now.
- **Cancelled stays under All**, as drawn. A tab for it was offered and turned
  down.
- **Plain text only.** The Figma shows some bold words, but the contract takes a
  plain string.

Taken as slips in the Figma: the "Tenant information" card title, "Enter visit
duration cap" on Delivery Method, "Page 1 of 10", a detail header and "Created
by" that name different people, a "Template detail" breadcrumb with no such
page, and `organisation_name`, which the API would refuse. Scheduled is `info`
and not orange, following `docs/design.md`.
