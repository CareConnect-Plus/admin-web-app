# 0020. Platform Audit Log: the reasoning

Build details are in [index.md](index.md).

## Context

The page was built before anyone designed it. Oluwaseun Jayeoba authorized that
on 2026-12-30, on sample rows. The spec recorded assumptions and said a decision
was still owed.

The sources disagree. Scope feature 29 asks for a required date range and for
PDF and CSV export with progress. The Figma (`HlaydYbHqVVzmZTPkusjmm`, node
`4604:119949`) opens on "All time" and exports CSV only. The API takes optional
dates and has one export with no choice of format.

The API also leaves a gap inside itself. It filters by an actor's ID, but lists
the actors as plain texts without saying what they are. Rows hold names and IP
addresses, so data protection rules apply. There is one developer and a deadline
at the end of January 2027.

## Options considered

### Option 1: Follow the Figma and the API, and add search

Dates are optional, the server makes the file, and actors come from the admin
directory.

**Pros**:

- Everything it needs exists today.
- The log always matches the server, whatever its size.

**Cons**:

- Two lines of the scope are not met as written.
- The actor filter needs a second permission.

### Option 2: Meet the scope as written

Require a date range, and make a PDF in the browser.

**Pros**:

- Nothing in the scope has to change.

**Cons**:

- A PDF needs every page of the log in the browser, plus a new library.
- A required range adds a step before anyone sees the newest events.

## Rationale

A required range usually protects a server from huge reads. Here the server
sends six rows at a time, so the rule would cost a step and protect nothing. A
PDF made in the browser would be slow on exactly the long ranges the scope
worries about, and evidence is better made by the system that holds the log.

Smaller choices:

- **Actors from the admin directory.** The API's own list came second. If its
  texts are names they cannot be sent as an ID, and if they are IDs nobody can
  read them.
- **Former admins are listed.** An audit often asks about someone who has left.
  Invited admins are left out, because they have not done anything yet.
- **The search stays out of the link.** The project keeps names out of URLs, and
  a search here is often a name.
- **No refresh while you read.** New events would push rows to the next page.
- **Six rows a page.** It is what the Figma draws.
- **Export for anyone who can read.** The file holds what the page shows, and a
  read only auditor is the person most likely to need it.
