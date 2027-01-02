# 0030. Training & LMS for an organisation: the reasoning

Build details are in [index.md](index.md).

## Context

The Training & LMS pages were built on 2026-12-30 from the Figma
(`HlaydYbHqVVzmZTPkusjmm`, node `4458:37922`), on stub data, because no endpoint
existed. Oluwaseun Jayeoba authorized that build. The spec recorded assumptions
and said a decision was still owed.

The API now has 13 training endpoints, and its idea of a course differs from the
screens. The screens upload video and document files, allow several right
answers, treat the assessment as optional, and can restore an archived course.
The API holds a video link, typed text and one right answer, needs a question
before it publishes, and has no restore. No training upload endpoint exists.

Publishing has a wide effect: every active carer of the chosen staff types gets
the course, due in 30 days, and is told. That makes a wrong or repeated publish
costly. Training records are also staff personal data in Nigeria, so NDPR (the
country's data protection regulation) applies.

There is one developer and a deadline at the end of January 2027.

## Options considered

### Option 1: Fit the screens to the API as it is

Keep the pages and layout. Change the course form to hold what the API holds.

**Pros**:

- The build can start today, and everything on screen is real.
- Courses made by another client can be edited without losing anything.

**Cons**:

- The form moves away from the Figma, and organisations host their own videos.

### Option 2: Keep the Figma and wait for the backend

Ask for uploads, several right answers and restore, then connect everything.

**Pros**:

- Matches the design, and admins upload files directly.

**Cons**:

- No date for any of it, so the module could miss the deadline.
- File storage and video playback are large pieces of backend work.

### Option 3: Connect the matrix now, leave courses on stub data

The matrix and carer pages fit the API almost as drawn.

**Pros**:

- Quick, with little rework.

**Cons**:

- The matrix would show courses that the course pages do not have. Half real and
  half made up data in one module misleads the people using it.

## Rationale

The deadline and the missing upload endpoint decide it. Option 1 gives a working
module now, and nothing in it blocks uploads later: a material already has a
kind, so an uploaded file could become another one.

Choices made inside that option:

- **Several ordered materials**, not one of each. An edit sends the whole
  course, so a form that understood only one video would delete the others.
- **Ask before every publish**, because messages to carers cannot be taken back.
- **Always send `publish: true` for an Active course.** The API does not say
  what `false` does, and taking a live course away from carers is the worse
  mistake. The live pass checks the guess. Blocking edits was the other choice,
  but then a typo in a live course could not be fixed.
- **Look for the same name after a lost create.** A second publish would assign
  a duplicate to everyone. The API offers no key for spotting a repeated
  request, so the name is the best check there is.
- **Server figures only.** The stubs worked compliance out in the browser. Doing
  both would let the page and the export disagree.
- **No content type filter.** The API cannot do it, and filtering one page in
  the browser would show wrong counts.
- **Move buttons, not dragging**, because they work with a keyboard and need no
  new library.
