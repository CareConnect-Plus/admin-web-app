# 0032. Organization profile: the reasoning

Build details are in [index.md](index.md).

## Context

The page was built before anyone designed it. Oluwaseun Jayeoba authorized that
on 2026-12-31, on stub data. On 2027-01-02 it was connected to the real API, and
the spec still said a decision was owed.

The Figma and the API do not match. The Figma draws 12 values, a photo and two
photo actions. The API's Organization group has one endpoint, which only reads.
It sends the name, the plan and the two limits the page needs. The platform side
already has every other detail except the photo, at `GET /sys/tenants/{id}`, but
a tenant admin cannot call it. So the gap is what the backend shares, not what
it knows.

A first version showed only the real values and left the other cards out. It
looked wrong beside the Figma, so the full layout came back with dashes. That
left two problems. An admin could read the dashes as a broken page or an empty
record, and nothing said who can correct a mistake.

The primary contact is personal data, so Nigeria's data protection law (NDPR)
applies to who receives it. There is one developer and a deadline at the end of
January 2027.

## Options considered

### Option 1: Keep it exactly as built

The full layout with dashes and no explanation.

**Pros**:

- No more work, and closest to the Figma.

**Cons**:

- The page looks broken, and an admin has no next step.
- A refused refresh would leave old details on screen.

### Option 2: Release now, explain the gaps, and fill them from the same endpoint

Adds a notice and a contact line now. The backend adds the missing fields to
`GET /tenant/organization`, then the photo.

**Pros**:

- It does not wait for the backend, and nothing on the page is false.
- One request and one failure state.

**Cons**:

- The page stays thin until slice 2.
- The endpoint must send different fields to different roles.

### Option 3: Hold the page until the backend is ready

Tenants keep seeing a placeholder until every value is real.

**Pros**:

- Nobody sees a dash.

**Cons**:

- The date depends on someone else, close to the deadline.
- It hides the plan and limits, which are useful and correct today.

### Option 4: A second endpoint for the private details

The contact and counts come from a new endpoint for the built in Tenant Admin.

**Pros**:

- A simple access rule for each endpoint.

**Cons**:

- Two requests and two failure states for one small page.

## Rationale

Option 2 fits the two forces that matter most: the deadline, and a backend that
is not ready. The values that exist are true and useful now, and the notice
removes the one real harm of the dashes.

Option 4 was close, because it protects the contact more simply. It lost because
the page is small, and the same protection is possible in one endpoint if the
backend leaves the fields out by role. That rule is written as a requirement,
not a hope, and slice 2 checks it on the live API.

Calls made while writing:

- **The notice reads fields that are never null.** The API says an optional
  value "can be null or missing", so an empty phone number looks the same as one
  that is not sent yet. Testing every field would keep the notice up for good.
  The other choice was a switch in the code, which someone must remember to
  remove.
- **The new fields sit beside the limits, with the platform side's names.** The
  existing labels and metrics then work unchanged. The other choice was nesting
  the same `usage` object, which would repeat both limits.
- **A photo saves as soon as it is picked**, as the Figma draws no Save button.
  The admin profile has one, so it previews first.
- **The photo limits match the admin photo**, so both sides reuse their checks.
  WebP was left out because the backend does not accept it there.
- **A lost photo answer is read again, never sent again**, as in the admin
  profile (spec 0033 AC-9).
