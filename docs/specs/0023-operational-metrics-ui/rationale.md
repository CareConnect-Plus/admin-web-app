# 0023. Operational Metrics: the reasoning

Build details are in [index.md](index.md).

## Context

The page was built before anyone designed it. Oluwaseun Jayeoba authorized that
on 2026-12-30, on sample figures. The spec recorded assumptions and said a
decision was still owed.

Here the API covers the whole Figma (`HlaydYbHqVVzmZTPkusjmm`, node
`4604:119221`), and the built page already uses its record types. What is left
is meaning. The API compares a period with the same number of days just before
it, while the Figma says "last month". The API has its own export, while the
page makes a file from the screen. Scope feature 31 asks for a refresh every 5
minutes, a last refresh time, and the last good figures when data is
unavailable.

These totals go into reports to people outside the team, so a figure that is
easy to misread is a real cost. There is one developer and a deadline at the end
of January 2027.

## Options considered

### Option 1: Connect the page as built, and correct its words

**Pros**:

- Small, and each label matches what the API measures.
- One way to export across the app.

**Cons**:

- Departs from the Figma's wording in two places.
- The export's contents are outside the app's control.

### Option 2: Connect it and keep the Figma's words and the on screen export

**Pros**:

- Closest to the design, and the file always matches the screen.

**Cons**:

- "vs last month" on the 10th suggests a whole month and means 10 days.
- Two ways of exporting to look after, and an unused endpoint.

## Rationale

The API and the page already agree on the data, so the only real risk is being
misread. Option 1 removes it for the price of a few words.

Smaller choices:

- **Old figures stay when a refresh fails.** This is the opposite of Platform
  Health (spec 0024), on purpose. These totals change slowly and nobody reacts
  to them in a crisis, so a figure from 5 minutes ago, with its time, beats an
  empty page.
- **Loading when the range changes.** Keeping the old figures until the new ones
  arrive feels quicker, but it puts one period's numbers under another period's
  label.
- **The same permission for the export.** The file holds what the page shows.
