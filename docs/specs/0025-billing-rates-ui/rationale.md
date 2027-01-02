# 0025. Billing rates: the reasoning

Build details are in [index.md](index.md).

## Context

The Billings pages were built before anyone designed them. Oluwaseun Jayeoba
authorized that on 2026-12-30, on stub data. They were connected to the real API
on 2027-01-02. The spec recorded assumptions and said a decision was still owed.

The sources disagree about how a price is set. The FRD, through scope feature
16, puts the price on the plan form, with a warning about the next billing
cycle. The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4604:120256`) draws a separate
Billings page, where each plan has a rate that starts on a chosen day. The live
API agrees with the Figma.

A rate is shared, as a plan is. One save changes the price for every
organisation on the plan. A rate that starts today is live at once, and the API
can cancel only a rate that is still waiting. The built page sent it with no
question.

Two things are not known. The contract does not say when an organisation already
on a plan pays the new price, or whether anyone tells it. The built pages hinted
at both: a card said tenants were "to be notified", and an empty plan offered
"to start billing". There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: Ratify it exactly as built

Keep the connected pages and change nothing.

**Pros**:

- No more work.

**Cons**:

- A typing mistake in a price reaches organisations at once.
- The pages promise notices and billing that nobody has confirmed.

### Option 2: Keep the live model and close its gaps

Keep separate rates with a start date. Add one question for the risky save, and
small guards around it.

**Pros**:

- Matches the Figma and the API, so the work left waits for nobody.
- Puts the friction only on the save that cannot be cancelled.

**Cons**:

- There is still no approval, and no undo once a rate has started.
- Differs from the FRD, so product has to accept that.

### Option 3: Put the price on the plan form, as the FRD says

One form for the plan and its price, with a billing cycle warning.

**Pros**:

- One place to set up a plan.

**Cons**:

- The plan endpoints take no price, so each save would need two calls that can
  half fail.
- No scheduled changes and no price history, unless they are added back.

### Option 4: A second admin approves each price

One admin proposes a rate and another accepts it.

**Pros**:

- The strongest guard for money.

**Cons**:

- The API has no approval step, so the work is blocked on the backend.
- Slow for a small platform team, where one person may be the only one on duty.

## Rationale

The API already keeps every version of a price, with its start date and who set
it. That is most of what money needs, so replacing the model would cost a lot
and gain little. What was missing is a pause before the one action that cannot
be taken back.

The question appears only for a rate that starts today on a plan with
organisations. A scheduled rate can still be cancelled, and a plan nobody is on
harms nobody. Asking every time would teach people to click through it. It reads
the figures and the count again just before asking, because that is what would
really change. This is the same rule spec 0022 uses for edits that take
something away.

Where the facts are missing, the pages stay quiet. An admin who believes
organisations were told will not tell them, so a hopeful text does more harm
than a plain one.

**Smaller choices**:

- **All four figures are required, and ₦0 is allowed.** An empty overage could
  mean free, unknown or not allowed. ₦0 means one thing. It also keeps a free
  plan possible.
- **Cancel and enter again**, rather than a Change button. The API cannot edit a
  waiting rate. Doing both calls behind one button could leave the plan with no
  scheduled change when the second call fails.
- **The annual hint does not block.** A yearly price above twelve months is
  almost always a slip, but it is not ours to forbid. Twelve exactly is normal,
  and the Figma shows it.
- **No fixed notice before a price goes up.** Nobody asked for one, the server
  would not enforce it, and it would delay fixing a price entered too low.
- **The same prices are refused.** A version that changes nothing clutters the
  history, and while it waits it blocks a real change.
- **Archived plans can be priced, and are marked.** Organisations stay on them
  and still pay. Restoring one just to change its price would offer it to new
  organisations meanwhile.
- **The permission is shared with plans.** The backend has only this one.
- **Any 5xx counts as a lost answer**, as in finance (spec 0010), because a
  price is money.
- **The list is put together in the browser.** The API lists one status at a
  time, so a plan whose first rate is waiting would otherwise not show, and an
  admin could not reach it.
- **The rate is read once more after "Start today".** That question can stay
  open for minutes, which is long enough for a colleague to change the price.
- **A change that is gone counts as cancelled.** After a lost answer, "yours was
  not saved" would be false. If a colleague cancelled it instead, the result is
  the same.
