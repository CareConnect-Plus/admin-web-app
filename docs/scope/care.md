# Intake & clinical

Patient intake, subscription plans, and the Clinical Command Center (FRD F-AD-06
to F-AD-12). The shared patterns this epic leans on (17 realtime and alerts, 20
exports) live in [foundations](foundations.md). Back to [index](index.md).

## Slice 5: Intake & plans

### 15. Intake assessment review

The Clinical Manager's queue of supervisor intake assessments, and the approve,
return, or override decision that activates a patient's plan. Reuses the queue
and decision patterns from KYC. **Done when:** the queue sorts oldest first,
labels resubmissions, and flags items older than 48 hours in amber; the detail
shows clinical notes, mobility, conditions, medications, care frequency,
recommended tier, and rationale; Approve asks for confirmation; Return and
Override need 20 char notes and Override needs a tier; the frozen patient
message shows when the API returns it.

- [ ] `/develop intake assessment review`

### 16. Subscription plan configuration · in-progress

Super Admins define the plans that care organisations can be put on: a name,
limits and features, with edits that apply at once. Prices are set under billing
rates. Drafts, publishing and version history were dropped (spec 0022), because
neither the Figma nor the API has them. **Done when:** an admin who may write
can create, edit, archive and restore plans, and a reader sees no controls; a
blank limit means no limit; an edit that takes something away from organisations
asks first; repeated names are refused; the last active plan cannot be archived;
every feature key is confirmed by the backend; and a plan's price can be set
under Billings.

- [x] Design it (spec): `/architect subscription plan configuration`
- Spec: [0022](../specs/0022-subscription-plans-ui/index.md). Billing rates:
  [0025](../specs/0025-billing-rates-ui/index.md).
- [ ] Build it: `/develop subscription plan configuration`
    - [x] The plans page on the real endpoints, with safe saving (AC-1 to AC-3,
          AC-6 to AC-8, AC-12 to AC-14)
    - [x] Blank limits, repeated names and the price link (AC-4, AC-5, AC-10,
          AC-11)
    - [x] The warning before organisations lose something (AC-9, and the rest of
          AC-12)
    - [ ] Confirmed feature keys, needed before release (AC-15)
    - [x] Billing rates: connect `/sys/billing-rates`, with safe saving (tried
          on the mock API only)
    - [x] Billing rates: ask before a price changes today, and safer saves and
          cancels (0025 AC-6, AC-10, AC-14 to AC-16, AC-19)
    - [x] Billing rates: annual fee hint, Archived marks and honest wording
          (0025 AC-2, AC-11, AC-12, AC-18)
    - [ ] Billing rates: live API pass with a Super Admin login, and the
          backend's answers on when organisations pay and whose "today" counts,
          needed before release
- [ ] Verify it: `/check verify subscription plan configuration`
- [ ] Test it: `/test subscription plan configuration`
- Code in `features/plans/`, `app/(admin)/plans/`, `features/billing/` and
  `app/(admin)/billing/`.

### 37. People & Care · in-progress · from spec 0031

Tenant admins register patients, plan their care, keep their health profile and
discharge them, to the Figma frames and the live patients API. **Done when:** an
admin who may write can add, edit, plan, approve and discharge, and a reader
sees no controls; approving a plan names medications that could be given twice;
health answers that did not save can be retried; nobody silently overwrites
someone else's change; removals need a reason; the list can be searched; and the
live API accepts every word the portal sends.

- [x] Design it (spec): `/architect people and care`
- [ ] Build it: `/develop people and care`
    - [x] The screens, connected to the patients API (AC-1 to AC-16)
    - [ ] Live API pass with a tenant login, needed before release (AC-25)
    - [x] Medication and save safety: approval warning, retry screen, edit clash
          check (AC-18, AC-22, AC-23)
    - [x] Removal reasons, health history and clearer dialogs (AC-19 to AC-21)
    - [x] Export for writers only, and the search box (AC-17, AC-24)
- [ ] Verify it: `/check verify people and care`
- [x] Test it: `/test people and care` spec
      [0031](../specs/0031-people-care-ui/index.md) · code in
      `features/patients/`, `features/pickers/`, `app/(admin)/patients/`

## Slice 6: Clinical command center

### 18. Incident map & visit panel · in-progress

A live map of every visit on site or checked out today, with a side panel to
read and a way to call the carer. Builds on 17. **Done when:** visits show as
pins with carer and patient; liveness concerns are marked, and a new one raises
a notice in any area; the map refreshes on its own and by hand, and says clearly
when it is out of date; the area filter works; Contact Carer is hidden for Read
Only Viewer. (Red Zone alerts, acknowledgement and biometrics moved to feature
38.)

- [x] Design it (spec): `/architect visits and live visit map`
- Spec: [0017](../specs/0017-visits-operations-ui/index.md) · code in
  `features/visits/` and `app/(admin)/visits/`.
- [x] Build it: `/develop incident map & visit panel`
    - [x] The map and panel, connected to the visits API (AC-5, AC-6, AC-8 to
          AC-10)
    - [x] Every area loaded once, figures counted from the pins (AC-7, AC-17)
    - [x] Liveness notices, hidden refresh and the tab title (AC-14, AC-15)
    - [x] Red banner when the map is out of date (AC-16)
- [ ] Verify it: `/check verify incident map & visit panel`
- [x] Test it: `/test incident map & visit panel`

### 19. Visit record · in-progress

The visits list and the full record of each visit, read only. **Done when:** an
admin can find a visit by status (Overdue included), date or search, and open it
from the list or the map to see timing, check in and out GPS, care delivery,
note, rating and any cancel reason. (The GPS log, full eMAR, supervisor approval
and biometric chart wait for the API.)

- [x] Design it (spec): `/architect visits and live visit map`
- Spec: [0017](../specs/0017-visits-operations-ui/index.md) · code in
  `features/visits/` and `app/(admin)/visits/`.
- [ ] Build it: `/develop visit record`
    - [x] The list and record, connected to the visits API (AC-1 to AC-4)
    - [ ] Live API pass with a tenant login, needed before release (AC-2, AC-4,
          AC-5)
    - [x] Overdue tab and search (AC-11, AC-12)
    - [x] Cancel reason (AC-13)
- [ ] Verify it: `/check verify visit record`
- [x] Test it: `/test visit record`

### 38. Red Zone alerts · needs a decision

Clinical alerts on the live map, acknowledged with a note. From spec 0017. Waits
for a real incident endpoint (today's returns sample data). **Done when:** Red
Zone pins pulse red (respecting reduced motion) and turn green once
acknowledged; an unacknowledged counter sits at the top; the panel shows
biometrics and the acknowledgement chain; Acknowledge needs a 10 char note and
is hidden for Read Only Viewer.

- [ ] Design it (spec): `/architect red zone alerts`

### 21. Incident log management

Incidents escalated past the supervisor, resolved and documented by the Clinical
Manager. **Done when:** the queue shows escalated and overdue incidents with
Critical in red and High in amber; status, severity, date, and patient filters
combine; the detail shows the full chain (carer, supervisor, admin); resolving
needs a 20 char note and a resolution status; Referred to External Authority
requires an authority name; resolved incidents can generate a report PDF. (The
list, the record and sign off moved to feature 40. Left here: resolution status,
referral and the report PDF, which wait for the API.)

- [ ] `/develop incident log management`

### 22. eMAR audit

A read only audit of every medication record, with exports for regulators.
**Done when:** a date range is required; the table shows all FRD columns; Missed
and Refused rows show amber; filters combine; the detail shows reasons and
supervisor notes, with the Returned reason inline; PDF and CSV export work; no
edit control exists anywhere; the empty state uses the FRD wording. (The dose
list and record moved to feature 40, where clinicians also act on them. Left
here: the read only audit view for regulators and its exports, which wait for
the API.)

- [ ] `/develop eMAR audit`

### 23. Carer matching · needs a decision

Assign a carer to a patient from a ranked shortlist, next to the supervisor's
intake summary. **Done when:** you pick a patient (active subscription only), a
future date, and a certification type; ranked carers with match scores show
beside the intake summary; choosing anyone below the top needs a 20 char
override reason; a nearby shift conflict shows a warning you must confirm; no
eligible carers shows the FRD message; confirming assigns the carer and shows
success.

- [ ] Design it (spec): `/architect carer matching`

### 24. Safe ranges & device status

Per patient biometric thresholds, plus a live panel of IoT device connections.
Builds on 17. **Done when:** the per patient form covers heart rate, systolic
and diastolic BP, glucose, and geofence with the FRD ranges and the "Minimum
value must be less than maximum value." message; a pending configuration list
shows patients with no thresholds; the device status panel per active visit
updates live; device offline alerts reach the alert center. (Linking, inactivity
limits and tenant wide EWS thresholds moved to feature 40. Left here: ranges for
each patient, the live panel and the alerts, which wait for the API.)

- [ ] `/develop safe ranges & device status`

### 40. Clinical management · in-progress · from spec 0011

Clinicians review incidents, doses, early warning scores, devices and review
dates on five pages, on the live clinical API. **Done when:** incidents can be
reviewed and signed off; a dose blocked by an interaction is approved or
withheld on purpose, and a new block shows within a minute; a score from too few
readings says so; thresholds, reviews and devices can be managed; a colleague's
decision is never silently replaced; a reader sees no controls.

- [x] Design it (spec): `/architect clinical management`
- [ ] Build it: `/develop clinical management`
    - [x] Incidents: list, record, review and sign off (AC-1 to AC-8)
    - [x] eMAR: list, refresh, approve or withhold, follow ups (AC-5, AC-9 to
          AC-13)
    - [x] EWS and its thresholds (AC-14 to AC-16, AC-24)
    - [x] Clinical reviews and Biometrics (AC-17 to AC-24)
    - [ ] Stubs removed, and a live API pass with a tenant login, needed before
          release (AC-1 to AC-24)
- [ ] Verify it: `/check verify clinical management`
- [x] Test it: `/test clinical management`
- Spec: [0011](../specs/0011-clinical-management-ui/index.md) · code in
  `features/clinical/` and `app/(admin)/clinical/`, tried on the mock API only
