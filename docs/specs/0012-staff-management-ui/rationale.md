# 0012. Staff Management: the reasoning

Build details are in [index.md](index.md).

## Context

The staff screens were built before anyone designed them. Oluwaseun Jayeoba
authorized that on 2026-12-26, when no staff endpoint existed. The spec recorded
assumptions read off the Figma and said a proper decision was still owed. The
endpoints are now live, and they answer several of those assumptions
differently.

Some differences are about what exists. The Figma adds seven kinds of staff, but
the API accepts two. It edits bank accounts, but the API only reads them. Staff
codes, training results and a staff type's rate history have no source. Other
differences are about what an action does: a suspension can be scheduled,
deactivating is permanent, and the API refuses to suspend someone during a
visit.

These actions cut off a person's access and affect when they are paid, and the
records are covered by the Nigeria Data Protection Act. There is one developer
and a deadline at the end of January 2027.

## Options considered

### Option 1: Connect the screens exactly as drawn

Map the API onto the Figma and fill the gaps with fixed values.

**Pros**:

- Least design work, and the screens match the Figma.

**Cons**:

- Five of the seven roles, the bank form and the payout day could never be
  saved.
- Made up values would sit beside real personal records.

### Option 2: Keep the structure and follow the API

Keep the pages and tabs. Remove what has no source, and add the states the Figma
did not draw.

**Pros**:

- Every value and control is real, and the build reuses patterns the portal
  already has.

**Cons**:

- Several pieces are not in the Figma, and carers still wait on KYC.

### Option 3: Build the whole Staff Management API group at once

Option 2, plus the KYC queue and decision, certificate review and competency
editing, which sit in the same API group.

**Pros**:

- A carer could go from invited to active in the portal.

**Cons**:

- Much larger. KYC has its own open decisions, already planned as feature 8.
- Certificates would be approved by people who cannot open the file.

## Rationale

Option 2 fits the deadline and keeps risky decisions honest. Option 1 would ship
controls that always fail. Option 3 is the better end state, but it joins two
designs, and an approval made without seeing the document is worse than none.
The cost is real: carers cannot be approved until features 7 and 8 exist, so
they should be built next.

Smaller calls made while writing this:

- **Scheduled change on a suspended person**: only Reinstate shows. One endpoint
  does both jobs, so a Cancel button could give someone their access back by
  accident. The runner up was Cancel with a warning, which relies on people
  reading it.
- **One change at a time**: Suspend and Deactivate are hidden while a change is
  scheduled, because the API holds only one. The runner up, replacing it
  silently, would lose the first reason.
- **Archived staff types are read only**: with no restore, an edit there helps
  nobody. The runner up was to keep Edit.
- **Pay bands come from the staff type's own record**: the dropdown endpoint
  does not say which type a band belongs to. The runner up was Finance's pay
  band list, which may need finance access.
