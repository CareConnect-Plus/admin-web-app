# 0014. Reports module: the reasoning

Build details are in [index.md](index.md).

## Context

The two pages were built on 2026-12-26 before anyone designed them, as Oluwaseun
Jayeoba authorized, and were connected to the API on 2027-01-02. The spec
recorded assumptions and said a decision was still owed.

The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4458:36330`) has two pages that match
neither scope feature 30 (reports for regulators) nor 31 (dashboards). The
module had no row in the scope, so nothing tracked what was left to do.

The satisfaction endpoints are fully described in the API docs. The five
operational ones are described as a plain object, and the docs point to a
handoff document that nobody on this project has. Guessing wrong there could put
a false figure in front of someone making care decisions.

Some of the Figma could also mislead: "Monthly" and "Last quarter" do not say
that they mean the last 30 and 90 days, and Filter by has a single choice. The
reports hold patient names with health details, which the NDPR (Nigeria's data
protection regulation) protects. There is one developer and a deadline at the
end of January 2027.

## Options considered

### Option 1: Confirm the build, and correct what misleads

**Pros**:

- Small: a few labels, one removed control, one limit and one live pass.
- Useful now, with the unknown part contained in one file and visible on screen.

**Cons**:

- The release depends on a live pass that needs real data in five reports.
- Departs from the Figma's words.

### Option 2: Wait for the backend to describe the five reports

**Pros**:

- No guesses, and a later rename would break the build and not the page.

**Cons**:

- The date is out of our hands, close to the deadline.
- The satisfaction page, which is ready, would wait for nothing if they ship
  together.

### Option 3: Fold the pages into the analytics dashboards (feature 31)

**Pros**:

- One place for every figure, and no extra scope row.

**Cons**:

- Brings region filters, drill down and a PDF export that the API does not have.
- Ties finished work to dashboards nobody has designed.

## Rationale

The unknown field names are a question of facts, and one sign in answers it.
That makes waiting for the backend (Option 2) a high price for little. Asking
them to publish the types stays worthwhile, because only that protects the page
from a later change.

Smaller choices:

- **Its own feature, 45.** It follows the Compliance module (44), which also
  came from the Figma and not from the FRD list.
- **Rolling days.** A period so far is nearly empty on the 1st, and the average
  rating is compared with the same number of days before. Finance keeps its own
  way because its figures follow the calendar.
- **No Filter by.** A control with one choice promises something it cannot do.
- **One permission.** The API groups all of this as Reports, and a rule kept
  only in the browser would look safer than it is. Access is controlled by
  giving the module to the right roles.
- **Read is enough to export.** The file holds what the page shows, as in
  Finance, Compliance and the audit log.
- **Feedback needs Visits read.** Patients' own words about a visit stay with
  the people who can already open it.
- **The notice is for everyone.** In a care report, a dash can read as "none".
  The reader has to know the figure is unknown.
- **365 days.** Enough for a trend, and the chart draws one point a day. The API
  states no limit, so this one is ours.
