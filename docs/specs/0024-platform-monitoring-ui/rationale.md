# 0024. Platform Health: the reasoning

Build details are in [index.md](index.md).

## Context

The page was built before anyone designed it. Oluwaseun Jayeoba authorized that
on 2026-12-30, on sample figures. The spec recorded assumptions and said a
decision was still owed.

The Figma (`HlaydYbHqVVzmZTPkusjmm`, node `4604:120823`) draws about twice as
much as the API sends. The API measures itself, from its last start and for 24
hours at most. It has no job queues, no second database, no percentiles and no
earlier figures to compare with. One pair looks alike and is not: the Figma says
uptime, and the API sends the share of requests answered without a server error.

People act on this page during an incident. A wrong or old number there costs
more than a missing one. Two or more admins can change the limits, and the API
has no version check. There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: Keep the whole Figma layout, with "not available" in the gaps

Connect what exists and mark the rest as missing.

**Pros**:

- The layout stays as drawn, and it is clear what is still to come.

**Cons**:

- About half the page would say that it has nothing to say.
- During an incident, an empty job queue panel looks like a fault.

### Option 2: Show only what the API sends

Remove the parts with no source and list them as owed.

**Pros**:

- Everything on the page can be trusted.
- Less code, and nothing to explain.

**Cons**:

- Departs from the Figma, and the panels must be brought back later.

### Option 3: Wait for the backend

Leave sample figures until the API covers the Figma.

**Pros**:

- The page is connected once, in full.

**Cons**:

- No date for it, and until then the page shows made up health figures.

## Rationale

The page exists so that someone can act on it, which makes trust its main
feature. Option 1 spends that trust on placeholders, and option 3 leaves made up
figures in a page about real incidents. Option 2 ships this month and loses
nothing that exists.

Smaller choices:

- **"API success rate", not uptime.** When the service is down it answers
  nothing, so the number does not fall. Calling it uptime would hide the very
  event it is named after. "Active admin sessions" follows the same rule,
  because the API counts admins only.
- **No hourly change anywhere.** Response time alone could be worked out from
  the 5 minute points. One card with a change beside three without looks broken.
- **The page judges the limits.** The server's `breaches` came second. Its
  metric names are free text, so an unknown one would be missed in silence.
- **Every minute.** Sessions, connections and the error rate move faster than
  the 5 minute points. The scope's 5 minute rule suits the slower dashboards.
- **Disconnected at once.** The Figma asks for it, and the next try is at most a
  minute away. Waiting 5 minutes came second, and lost because nobody can tell a
  short drop from an outage while it happens.
- **10 seconds for a read.** With the usual 30 seconds and a retry, a hanging
  API would take a minute to show, which is the one moment the page is for.
- **The 2 minute rule.** A hidden tab stops refreshing, so coming back would
  otherwise flash hour old figures as if they were live.
- **Max Failed Jobs stays in the form.** The API requires it. Hiding it would
  mean sending a number that nobody chose.
