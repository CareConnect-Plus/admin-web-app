# 0010. Finance: the reasoning

Build details are in [index.md](index.md).

## Context

The seven finance screens were built before anyone designed them. Oluwaseun
Jayeoba authorized that on 2026-12-26, when no finance endpoint existed. The
spec recorded assumptions read off the Figma and said a proper decision was
still owed. The endpoints are now live, and they answer some of those
assumptions differently.

The largest difference is what a button does. The API docs say: "No bank
transfer or debit is made by the API: finance records the result." The Figma
shows no step for recording a result, so a payout built as drawn would stay
Pending forever.

Other differences could mislead people about pay. The Figma retries failed
visits, but in the API a failed visit does not qualify for pay, and only a
pending one can be recalculated. The deduction form suggests it changes what a
carer earns, but the API keeps those sets for the records only. Some figures,
such as a wallet balance before and after one visit, have no source at all.

Mistakes here are hard to undo. The docs describe no way to take back a payout
result, and the carer is told at once. Bank details are personal data under the
Nigeria Data Protection Act. There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: Connect the screens exactly as drawn

Map the API onto the Figma and leave out everything it does not draw.

**Pros**:

- Least work, and the screens match the design.

**Cons**:

- No payout or collection could ever be finished in the portal.
- Retry would be refused on every failed visit.
- It would show balances and promises that nothing supports.

### Option 2: Keep the pages, connect them, and add the missing steps

Keep the structure and look. Add running, recording, registering and resolving.
Remove what has no source.

**Pros**:

- The full cycle works, from a visit to a recorded payment.
- Most of the built screens are reused.

**Cons**:

- Some windows are built without a design.
- It is the larger build, in a month with little room.

### Option 3: Ship it view only until payments are automatic

Connect the reads now, and wait for the backend to move money itself.

**Pros**:

- No risk of a wrong record, and no undrawn windows.

**Cons**:

- Finance would track every payout elsewhere, with no known end date.
- Carers would not see that they were paid.

## Rationale

Option 2 is the only one that finishes the job. Recording results is the whole
point of this API, so leaving it out (Option 1) or putting it off (Option 3)
would leave the portal with records that never end.

Since money records cannot be taken back, the design spends its effort on doing
each thing once. One record can settle its own doubt: read it again and its
status tells you. A run cannot, because the API has no list of runs. That is why
runs use the stronger rule from tenant payments (spec 0029), where the admin
ticks that they checked, and single records use the lighter one from clinical
decisions (spec 0011).

Write covers every action because that is what the server enforces. A stricter
rule in the portal would hide buttons without protecting anything. Two person
approval is worth having, but only the server can provide it, so it is a
request.

Each missing figure was removed rather than worked out in the browser. A balance
computed here could disagree with the one the carer sees in the app.

The Figma wording was kept on the windows it draws, as the engineer chose. The
recommendation was to reword them, because "Execute Run" can suggest that the
bank is debited. Two exceptions remain. The Cancel mandate window loses two
promises the API does not make, and messages after an action say what was
recorded.

## How this fits the scope

Features 25 to 28 came from the product requirements document, which describes
platform finance with patient wallets, payroll, exchange rates and payment
gateways. The Figma and the API describe an organisation's own finance instead.

- This module becomes its own feature, 41.
- Feature 26 (payroll) is replaced by it. Payouts cover the review of a pay
  period, the disbursement and the status of each carer.
- Features 25, 27 and 28 stay planned. No endpoint covers patient wallets, the
  platform overview, exchange rates or gateways.
