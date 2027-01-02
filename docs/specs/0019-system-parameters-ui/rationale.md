# 0019. System Parameters: the reasoning

Build details are in [index.md](index.md).

## Context

The page was built before anyone designed it. Oluwaseun Jayeoba authorized that
on 2026-12-30, on sample figures, and the spec recorded assumptions. On
2027-01-02 the page moved to the real endpoints. A decision was still owed.

Three sources disagree. Scope feature 33 wants one screen for every platform
setting, with last modified details, a history for each field and the FRD's
confirmation wording. The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4604:119798`)
draws one form with ten values and one Save button, and puts the regulatory
settings on a page of their own. The API sends ten values and two session
counts, with no last modified details and no history. The FRD wording is not in
the repo.

One save changes the platform for every organisation within 20 seconds,
including people already signed in. Typing 5 instead of 50 is easy to do and
hard to notice. The values are rarely changed, and more than one admin can
change them. The API has no version check.

The contract says the audit log holds "every change made in the Super Admin
portal", with each field before and after. It does not say what these settings
are called there. There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: Keep the page, ask before saving, link to the Audit Log

Confirm what is built, add a question that lists the changes, and use the
existing Audit Log as the history.

**Pros**:

- Little left to build, and the working screens stay.
- One source of truth for history.

**Cons**:

- The history is a click away, and needs the right to open the Audit Log.
- The link waits for a value that only the live API can show.

### Option 2: Show the last change and a history on the page

Read the audit log here, and show who changed the settings last, with a history
panel.

**Pros**:

- Closest to the scope, with the answer where the question comes up.

**Cons**:

- A second audit view to build and keep in step with the first.
- Admins without Audit Log access would see an empty space.

### Option 3: Wait for the backend to add last modified details and history

Ask for the fields on the parameters endpoint itself.

**Pros**:

- The cleanest data, for every admin who can read the settings.

**Cons**:

- No date for it, and it repeats what the audit log already stores.

### Option 4: One combined screen for every platform setting

Follow the scope wording, and merge in Regulatory & Compliance.

**Pros**:

- One place to look.

**Cons**:

- Departs from the Figma and rebuilds working screens.
- Ties ten simple numbers to compliance rules that are still undecided.

## Rationale

Option 1 puts the effort where the harm is. The real danger here is a wrong
value reaching every organisation, and the question before saving deals with
that directly. History matters less often, and the backend already records it,
so a link gives admins the answer without a second copy of the Audit Log to
maintain. That fits one developer and a deadline this month.

The smaller calls:

- **Ask on every save, not only risky ones.** Saves are rare, so the extra click
  costs little. Any setting can be mistyped, and a rule for "risky" would need
  its own upkeep. The warnings cover the two cases where a number does not show
  its effect.
- **Ask after the check for a colleague's change, not before.** The list then
  compares with what is really on the server. Asking first was the runner up,
  but after "Save anyway" its list would leave out what is being undone.
- **Hold the history link until its filter is known.** A wrong filter shows an
  empty list, which reads as "nothing ever changed".
- **Leave the three missing ranges to the API.** A guessed limit could block a
  value the server accepts.
- **Ask for write, not configure.** It matches the other System Configuration
  pages. The platform session timeout in spec 0009 needs configure, but under
  Access Management, so the backend has to confirm this.
- **Plain wording in place of the FRD's.** The FRD text is not available, and
  the list says more than a fixed sentence would.
