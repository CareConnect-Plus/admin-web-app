# 0013. Compliance module for an organisation: the reasoning

Build details are in [index.md](index.md).

## Context

The Compliance pages were built before anyone designed them. Oluwaseun Jayeoba
authorized that on 2026-12-26, on stub data, because the endpoints did not exist
yet. The spec recorded assumptions and said a decision was still owed. The API
now has seven compliance endpoints.

The sources disagree. The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4458:37360`)
draws a consent audit log and an NDPR report generator. The API supports both,
but does not send the consent's source, its verification proof or a retention
end date. It sends a version, a reason, who processed the consent and a number
of years instead. Scope feature 30 describes something larger: seven report
types, emailed links and a 7 day expiry. The API has none of that.

The records are personal and health data about patients in Nigeria, so NDPR
applies. A consent log is evidence, so showing a guess as a fact does real harm.
There is one developer and a deadline at the end of January 2027.

## Options considered

### Option 1: Keep the Figma exactly

Connect what fits, and show "Not recorded" for the fields the API lacks until
the backend adds them.

**Pros**:

- Matches the design, and nothing is removed.

**Cons**:

- Every record would say its proof is not recorded, which reads as a compliance
  failure when it is only a missing field.

### Option 2: Keep the Figma structure and follow the API's data

Keep both pages and their layout. Show the fields the API sends, and add search
and downloads, which it supports.

**Pros**:

- Everything on screen is real, and the build can start today.

**Cons**:

- The drawer and filters move away from the Figma.
- Two consent codes stay assumed until the backend confirms them.

### Option 3: Wait for an API that covers feature 30

Ask for the seven report types, emailed links and stored files, then build once.

**Pros**:

- One build, and the scope's whole idea is covered.

**Cons**:

- Nothing ships until the backend has done all of it, which is unlikely before
  the deadline.

## Rationale

The Figma and the API agree on the two pages, so the structure stays. They
disagree on a few fields, and there the API wins: in a log that serves as
evidence, a row that is always empty is worse than no row. Option 3 would hold
back two useful pages for a feature nobody has designed yet, so feature 30 stays
on the scope by itself.

Smaller choices, most of them made by the engineer on 2027-01-02:

- **The event in the table, both facts in the drawer.** The table then agrees
  with its tabs. One status field in the drawer came second, and lost because an
  old grant would look like it had changed.
- **A fixed list of consent types.** The API offers no list. Leaving the filter
  out came second. Rows use the API's own category name, so a wrong guess
  affects only the filter.
- **One choice for each filter.** The API takes one value. Filtering several in
  the browser would break the paging.
- **Export what is filtered.** It matches the Finance export, so one button
  means the same thing everywhere.
- **Warn after a lost answer, without blocking.** Finance blocks until the admin
  ticks a box, because money could move twice. Here the worst case is one extra
  line in a log. Finding the report automatically came second, and lost because
  it could pick the wrong one.
- **Check the 2 years in the form.** The error explains the rule. Greyed out
  days in the calendar would not.
- **Search outside the URL.** It may hold a patient's name, and URLs end up in
  history and logs. Support keeps its search in the URL, but that was decided
  for tickets only.
- **A 2 minute wait for files.** The usual 30 seconds could turn a slow report
  into a lost answer, and so into duplicates.
- **A new scope feature.** It gives this work its own finish line, without
  dropping what feature 30 asks for.
