# 0022. Subscription plans: the reasoning

Build details are in [index.md](index.md).

## Context

The plans page was built before anyone designed it. Oluwaseun Jayeoba authorized
that on 2026-12-30, on stub data. It was connected to the real API on
2027-01-02. The spec recorded assumptions and said a decision was still owed.

The sources disagree about what a plan is. The FRD, through scope feature 16,
describes three fixed plans (Basic, Standard and Premium), edited as drafts and
then published, with the price on the form and a version history. The Figma
(`HlaydYbHqVVzmZTPkusjmm`, node `4604:117516`) draws any number of plans,
created and edited in one step, with Archive and Restore. The live API agrees
with the Figma, and has no endpoint for drafts, publishing or versions.

A plan is shared. The API docs say an edit "applies at once to every
organisation on the plan", so one save can lower a limit or remove a feature for
many care organisations that are caring for patients that day. The built page
saved with no warning. It also required all three limits, while the API lets
each be empty, so renaming an unlimited plan would have forced limits onto
everyone on it.

The feature keys the form sends are guesses, because the contract types them as
plain text. There is one developer and a deadline at the end of January 2027.

## Options considered

### Option 1: Ratify it exactly as built

**Pros**:

- No more work.

**Cons**:

- Plans with no limit cannot be edited without adding limits.
- An admin can take a feature from every organisation on a plan without being
  told.

### Option 2: Keep the live model and close its gaps

**Pros**:

- Matches the Figma and the API, so almost nothing waits for the backend.
- Covers the real risk, an edit that takes something away, with one
  confirmation.

**Cons**:

- No undo and no history on this page.
- Differs from the FRD, so product has to accept that.

### Option 3: Drafts, publishing and version history, as the FRD says

**Pros**:

- An edit can be prepared and checked before it reaches anyone.
- Shows who changed what, and when.

**Cons**:

- The backend has none of it, so the work is blocked and the built page is
  thrown away.
- Hard to fit before the deadline, with one developer.

## Rationale

Drafts exist to stop a half finished or harmful edit from reaching
organisations. A plan is only a name, three numbers and a few switches, so there
is little to prepare in stages. What matters is seeing the harm before saving,
and the confirmation gives that with no backend work. Option 3 would hold the
page back for endpoints nobody has planned.

The confirmation appears only when something is taken away. Asking on every save
would teach people to click through it, and then it would not help on the one
edit that matters. It compares with the plan as the server has it at that
moment, because that is what the organisations would lose.

**Smaller choices**:

- **Blank means no limit**, rather than a checkbox on each box. It is what the
  API stores, and the card already says "No limit".
- **Repeated names are refused in the form.** Two cards with the same name are
  easy to mix up when assigning a plan, and the contract does not say whether
  the server refuses them. Archived plans count, because they can be restored.
- **Archived plans stay editable.** Organisations stay on them, and restoring a
  plan just to correct it would offer it to new ones meanwhile.
- **Archiving is not blocked while organisations are on a plan**, because none
  of them loses anything.
- **A plan may have no features.** Tenant Management (spec 0029) assumes core
  features may come with every plan without being listed.
- **A plan with no price can be assigned.** Blocking that would change Tenant
  Management too. The link makes the next step easy to find.
- **Feature keys stay in the code**, once confirmed. An endpoint would never
  drift, but the list changes rarely and the endpoint does not exist.
- **Billing rates stay in spec 0025.** Money has its own rules about dates and
  scheduled changes.
- **A name is checked only when it is new or changed.** Two plans that already
  share a name could otherwise never be edited again.
