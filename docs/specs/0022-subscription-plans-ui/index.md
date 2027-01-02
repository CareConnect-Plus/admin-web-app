# 0022. Subscription plans, what care organisations can be put on

**Date**: 2027-01-02 **Status**: In Progress

## Summary

Super Admins create, edit, archive and restore subscription plans on one page. A
plan is a name, three limits and a list of features. Changes apply at once, with
no drafts and no version history, because that is how the Figma and the live API
work. The page is built and connected. This spec confirms that build and adds
four things: empty limits, a warning before organisations lose something, a
check for repeated names, and a link to set the price.

## Requirements

**User stories**:

- As a Super Admin, I want to define plans with limits and features, so that I
  can put each care organisation on the right one.
- As a Super Admin, I want to know when an edit takes something away from
  organisations, so that I do not cut them off by accident.
- As a Super Admin, I want to retire a plan without disturbing the organisations
  already on it.
- As a platform admin who may only read, I want to see the plans without
  controls I cannot use.

**Acceptance criteria** (_new_ and _changed_ mark what this spec adds to the
build):

- **AC-1**: A platform admin with `SUBSCRIPTION_BILLING.read` sees Subscription
  Plans in the sidebar and can open `/plans`. Nobody on the tenant portal can.
- **AC-2**: The page shows total plans, active plans and monthly recurring
  revenue, then a card for each plan, newest first and four to a page. A card
  shows the price, limits, assigned tenants and features. An empty limit reads
  "No limit", a plan with no features reads "None", and a revenue the API does
  not send reads as not available.
- **AC-3**: Each tab (All, Active, Archived) shows only its plans, and changing
  tab returns to page 1. An empty tab says so.
- **AC-4** _(changed)_: Create Plan stays greyed out until something is typed.
  Only the name is required, up to 60 characters. Each limit is blank, or a
  whole number of 1 or more, and a hint on each box says that blank means no
  limit. Features may all be off. A created plan is active and shows first under
  All.
- **AC-5** _(changed)_: Edit opens with the plan's values, with an empty limit
  shown as blank. Save Changes stays greyed out until something differs. An
  archived plan can be edited too. Renaming a plan with no limits saves without
  adding any.
- **AC-6**: Archive and Restore ask first, then move the plan between the tabs.
  Archiving says how many organisations stay on the plan. The last active plan
  cannot be archived, and the button says why.
- **AC-7**: Without `SUBSCRIPTION_BILLING.write`, no create, edit, archive or
  restore control shows.
- **AC-8**: With no plans, the Figma empty state shows, and the figures show
  what the API sends.
- **AC-9** _(new)_: When an edit takes something away from a plan that has
  organisations on it, a confirmation opens before anything is sent. It names
  how many organisations are on the plan and lists each lowered limit (from and
  to) and each feature switched off. Going from no limit to a number counts as
  lowered. Limits are listed first, then features, both in the order of the
  form. Cancel returns to the form with the edits kept. Any other edit, or a
  plan with no organisations, saves directly.
- **AC-10** _(new)_: A name another plan already has, active or archived, is
  refused beside the Plan Name box and nothing is sent. Capitals and extra
  spaces do not make a name different. The plans are read again just before the
  check, and if that read fails nothing is sent. The check runs only on a new
  plan or a changed name, so a plan that already shares a name can still be
  edited.
- **AC-11** _(new)_: On a plan with no price, "Set under billing rates" is a
  link to `/billing`. The plan can still be assigned. Billings lists real plans
  only once spec 0025 is connected.
- **AC-12**: Before an edit is saved, the plan is read again. If someone else
  changed it, the page asks whether to reload or save anyway. If it already
  matches what the form would send, an earlier save went through, so it counts
  as saved and nothing is sent. Before an archive or restore, the whole list is
  read again, and nothing is sent if the plan already moved, is gone, or is the
  last active one. If that read fails, nothing is saved.
- **AC-13**: When no answer comes back, the page says it could not confirm the
  change, reads the plans again, and never sends the change twice by itself.
  What was typed stays. Creating again after a lost answer is refused as a
  repeated name when the first one was saved, which prevents a second copy. A
  refused value shows beside its box, or in a toast when it is about no box.
- **AC-14**: Loading, error and access denied each have their own state. A
  failed refresh keeps what is already shown, unless access was taken away.
- **AC-15** _(new)_: Every feature key the form sends is one the backend team
  has confirmed. A key the app does not know still shows on the card, and is
  kept when the plan is saved, also when someone else added it after the form
  opened and the admin chose Save anyway.

Out of scope: setting or changing the price (spec 0025), drafts, publishing and
version history.

## Decision

**Chosen option**: Option 2: Keep the live model and close its gaps

Keep the built page on the Figma and API model, where an edit applies at once,
and make the risky edits visible before they happen.

**Exact wording** (new text):

| Where                                   | Text                                                                                                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hint under each limit box               | "Leave blank for no limit."                                                                                                                                                                               |
| Repeated name                           | "Another plan already has this name"                                                                                                                                                                      |
| Loss confirmation, title                | "Take this away from organisations?"                                                                                                                                                                      |
| Loss confirmation, one organisation     | "1 organisation is on this plan. Saving applies to it at once."                                                                                                                                           |
| Loss confirmation, several              | "{count} organisations are on this plan. Saving applies to them at once."                                                                                                                                 |
| Loss confirmation, one line per limit   | "Maximum active patients: from 2,000 to 1,500", or "from no limit to 1,500". The others read "Maximum active carers" and "Visit duration cap", with "hrs" after the visit numbers ("from 8 hrs to 6 hrs") |
| Loss confirmation, one line per feature | "{feature} is switched off", with the feature's name from the form                                                                                                                                        |
| Loss confirmation, buttons              | "Cancel" and "Save changes"                                                                                                                                                                               |
| Sheet description, create               | "Set up a subscription plan by defining its usage limits and included features. You set its price under billing rates."                                                                                   |
| Sheet description, edit                 | "Update the plan's usage limits and included features. Changes apply at once to every organisation on it."                                                                                                |

**Implementation skills**: `tanstack-query` and `msw`, both already used by this
feature.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Feature design

**Data model**: the app stores nothing new. The server owns `Plan`
(`features/plans/types.ts`).

| Field                                       | Type               | Empty?                         | Who sets it                        |
| ------------------------------------------- | ------------------ | ------------------------------ | ---------------------------------- |
| `id`, `createdAt`                           | uuid, date time    | no                             | server                             |
| `code`                                      | text               | may be empty                   | server; tenants are assigned by it |
| `name`                                      | text, up to 60     | no                             | the form                           |
| `visitHoursCap`, `maxCarers`, `maxPatients` | whole number       | yes, and that means no limit   | the form                           |
| `features`                                  | list of keys       | may be an empty list           | the form                           |
| `status`                                    | ACTIVE or ARCHIVED | no                             | Archive and Restore                |
| `monthlyFee`, `annualFee`                   | naira              | yes, until a rate is in effect | billing rates (spec 0025)          |
| `assignedTenants`                           | whole number       | no                             | server                             |

One plan has many tenants, and a tenant has at most one plan (spec 0029).

**State transitions**: created → ACTIVE. ACTIVE → ARCHIVED (Archive, unless it
is the last active plan). ARCHIVED → ACTIVE (Restore). Nothing is deleted.

**API surface** (all under `/api/v1/admin`, bearer token, platform portal):

| Endpoint                  | Method | Input                                    | Output           | Permission                   | Key errors                       |
| ------------------------- | ------ | ---------------------------------------- | ---------------- | ---------------------------- | -------------------------------- |
| `/sys/plans`              | GET    | `status=ALL`                             | every `Plan`     | `SUBSCRIPTION_BILLING.read`  | 401, 403                         |
| `/sys/plans/summary`      | GET    | none                                     | `PlanCards`      | `SUBSCRIPTION_BILLING.read`  | 401, 403                         |
| `/sys/plans/{id}`         | GET    | none                                     | `Plan`           | `SUBSCRIPTION_BILLING.read`  | 401, 403, 404                    |
| `/sys/plans`              | POST   | `name`, `features`, three limits or null | the new `Plan`   | `SUBSCRIPTION_BILLING.write` | 400 or 422, shown beside its box |
| `/sys/plans/{id}`         | PUT    | the same, always complete                | the saved `Plan` | `SUBSCRIPTION_BILLING.write` | 400 or 422, 404                  |
| `/sys/plans/{id}/archive` | POST   | none                                     | the saved `Plan` | `SUBSCRIPTION_BILLING.write` | 404, 409                         |
| `/sys/plans/{id}/restore` | POST   | none                                     | the saved `Plan` | `SUBSCRIPTION_BILLING.write` | 404, 409                         |

The contract documents no error codes for plans, so these statuses are assumed.

**Order of an edit**: check the form → if the name changed, read the list again
and check the name (AC-10) → read the plan again → stop as saved if it already
matches → ask about someone else's change (AC-12) → add any unknown feature key
the newest plan has → ask about losses (AC-9) → send once. Cancel in either
question sends nothing and keeps the edits.

**Order of a create**: check the form → read the list again and check the name →
send once.

**Value sourcing**:

| Action         | Value                            | Source                                                                                                                    |
| -------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Open the page  | The three figures                | `GET /sys/plans/summary`                                                                                                  |
| Open the page  | Card order                       | `createdAt`, newest first, sorted on the page                                                                             |
| Open the page  | Tabs and pages                   | Made on the page from the full list, since the API does not page it                                                       |
| Show a card    | Tag names and colours            | `PLAN_FEATURES` in `features/plans/features.ts`; an unknown key is turned into words                                      |
| Create or edit | A blank limit                    | Sent as `null`, never left out or sent as 0                                                                               |
| Create or edit | Whether a name is taken          | `GET /sys/plans`, read again just before sending, without the plan being edited. Trimmed, inner spaces joined, lower case |
| Create or edit | Feature keys                     | The list the backend team confirms, kept in `PLAN_FEATURES`, plus any unknown key on the newest plan                      |
| Create or edit | A new key's name, tag and colour | The name the backend team gives, else the key in words; grey; last in the form and on the card                            |
| Edit           | What counts as lost              | The form's values compared with the plan just read again, not with what the form opened with                              |
| Edit           | How many organisations           | `assignedTenants` on the plan just read again                                                                             |
| Archive        | How many organisations stay      | `assignedTenants` on the card                                                                                             |
| Archive        | Whether it is the last active    | The list read again just before sending                                                                                   |
| Price link     | Where it goes                    | `/billing`, not a plan's own rate page, which is empty for a plan with no rate                                            |

**Key invariants**:

- A limit is never invented: blank stays blank.
- No loss reaches organisations without the confirmation (AC-9).
- At least one plan stays active. The app checks first, but only the server can
  guarantee it.
- A feature key the app does not know is never dropped by a save.
- A change is never sent twice by itself.

**Security model**: platform portal only. `SUBSCRIPTION_BILLING.read` opens the
page and `SUBSCRIPTION_BILLING.write` shows the controls. The server checks both
again. Plans hold no personal or health data. Recording changes in the audit log
is the backend's job.

**Configuration required**: none. `NEXT_PUBLIC_API_REAL` takes the `plans`
group.

**Critical test scenarios**:

- Rename a plan that has no limits: it saves at once and every limit is sent as
  null, verifies **AC-4**, **AC-5**
- Lower a limit and switch a feature off on a plan with organisations: both are
  listed, Cancel keeps the edits, and confirming sends one save, verifies
  **AC-9**
- Put a number on a limit that was empty: it counts as a loss, verifies **AC-9**
- Raise a limit, clear one, or edit a plan with no organisations: no
  confirmation, verifies **AC-9**
- Someone else changes the plan first: that question comes first, and losses are
  worked out from their version, verifies **AC-9**, **AC-12**
- A plan that shares its name with another can still have a limit changed,
  verifies **AC-10**
- The list cannot be read before a create: nothing is sent, verifies **AC-10**
- " growth PLUS " is refused when "Growth Plus" is archived, and a plan can be
  saved under its own name, verifies **AC-10**
- A plan with a feature key the app does not know keeps it after a save, also
  after Save anyway when someone else added it, verifies **AC-15**
- A lost answer on create sends one request, verifies **AC-13**
- An edit was saved but its answer was lost: saving again sends nothing and
  blames nobody, verifies **AC-12**
- An admin without write access sees no controls, verifies **AC-7**

## Build plan

The thread through every layer is already built, so what is left thickens it one
strand at a time.

1. [x] Plan calls, queries, types and mock handlers, satisfies **AC-2**,
       **AC-14**
2. [x] Page, figures, cards, tabs and states, satisfies **AC-1**, **AC-2**,
       **AC-3**, **AC-7**, **AC-8**, **AC-14**
3. [x] Create and edit sheet, satisfies the built parts of **AC-4** and **AC-5**
4. [x] Archive and Restore, satisfies **AC-6**
5. [x] Checks before saving and lost answers (`usePlanActions`, `safety.ts`),
       satisfies **AC-12**, **AC-13**
6. [x] Make the limits optional: schema, hints, and `null` for a blank one.
       `PlanInput` needs an override that allows null. Update the two sheet
       descriptions, satisfies **AC-4**, **AC-5**
7. [x] Refuse a repeated name in `usePlanActions`, from a fresh read of the
       list, and show it beside the box, satisfies **AC-10**
8. [x] Work out the losses in `safety.ts` and ask in a confirmation inside the
       sheet, after the clash check. Keep unknown keys from the newest plan, and
       treat a plan that already matches as saved, satisfies **AC-9**,
       **AC-12**, **AC-15**
9. [x] Turn "Set under billing rates" into a link on `PlanCard`, satisfies
       **AC-11**
10. [ ] Put the confirmed keys in `PLAN_FEATURES` and remove the `ASSUMED` notes
        there, satisfies **AC-15**. Waits for the backend team
11. [x] Update `verify.md` for AC-9 to AC-15, satisfies **AC-9** to **AC-15**

## Consequences

**Positive**:

- Plans with no limit can be edited safely.
- Nobody cuts off an organisation without seeing it first.
- The page matches the API exactly, so it needs no backend work except the key
  list.

**Negative / tradeoffs**:

- There is no undo and no record here of what a plan used to be. A mistake
  reaches organisations at once.
- Leaving a limit blank by accident on a new plan gives it no limit. Only the
  hint guards against that.
- The feature list lives in the code, so a new backend feature needs an app
  release before it can be switched on.
- The checks run in the browser. Two admins saving in the same moment can still
  overwrite each other.
- An organisation can be put on a plan that has no price.

**Neutral**:

- The confirmation, the hints, the link and the two descriptions are not in the
  Figma.
- An organisation with its own limit or switched off feature may lose less than
  the confirmation lists. Its own page shows what it has.

## Follow-up

- [ ] Ask the backend team for the valid feature keys with their names, and
      whether "Analytics" is Advanced Reporting. Also ask whether any saved plan
      uses another key. Those would need changing on the server, since the form
      would keep them with no switch. **Do this before release.** The features
      on a tenant's subscription (`GET /sys/tenants/{id}/subscription`) show the
      keys the server uses today.
- [ ] Ask the backend team whether the server blocks archiving the last active
      plan and repeated names, and which error codes it sends. A 409 for a
      repeated name shows as a toast until its code is known.
- [ ] Ask the backend team to confirm that `null` in an edit clears a limit.
- [ ] Ratify billing rates: `/architect billing rates` (spec 0025), then connect
      its endpoints. **Release this page together with it or after it**: until
      then, a real plan does not appear under Billings, so its price cannot be
      set.
- [ ] Tell product that drafts, publishing and version history from the FRD are
      dropped for plans. System configuration and the audit log were meant to
      reuse that version history pattern, so they need their own.
- [ ] Try the page against the real backend. So far it ran on mock data only.
