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

Super Admin edits Basic, Standard, and Premium as drafts, then publishes. Sets
the version history pattern that system configuration and the audit log reuse.
**Done when:** each plan editor has every FRD field with its range (price 0 to
1,000,000 NGN, visits at least 1); Save as Draft and Publish (with confirmation)
are separate; a price increase warns about the next billing cycle; archiving the
last Active plan is blocked; version history shows what changed between
versions.

- [ ] Design it (spec): `/architect subscription plan configuration`
- Spec: [0022](../specs/0022-subscription-plans-ui/index.md), assumed decision
  (spec 0022), built to the Figma model, owes ratification.
- [ ] Build it: `/develop subscription plan configuration`
    - [x] Plan list, create, edit, archive and empty state screens (UI only,
          stubbed plans)
    - [x] Billing rate screens: price changes with an effective date, and their
          history (UI only, stubbed rates). Spec:
          [0025](../specs/0025-billing-rates-ui/index.md), assumed decision,
          owes ratification.
    - [ ] Drafts, publishing and version history for the plan itself
    - [ ] The real endpoints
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

A live map of every active visit and Red Zone alert, with a side panel to read
and acknowledge. Builds on 17. **Done when:** In Progress visits show as pins
with carer and patient on hover; Red Zone pins pulse red (respecting reduced
motion), overdue pins show amber, acknowledged pins turn green; an
unacknowledged Red Zone counter sits at the top; the map refreshes every 30
seconds and has a manual refresh; view, status, acknowledgement, and date
filters work (date defaults to today); the side panel shows biometrics and the
acknowledgement chain; Acknowledge needs a 10 char note and is hidden for Read
Only Viewer.

- [ ] Design it (spec): `/architect incident map & visit panel`
- Spec: [0017](../specs/0017-visits-operations-ui/index.md), assumed decision
  (spec 0017), built to the Figma model, owes ratification.
- [x] Build it: `/develop incident map & visit panel`
- Code in `features/visits/` and `app/(admin)/visits/`.

### 19. Visit record · in-progress

The full record behind a map pin, for drilling into a visit. **Done when:** from
the map you can open a visit showing GPS log, care notes, eMAR, supervisor
approval status, and a biometric stream chart; everything is read only.

- [ ] Design it (spec): `/architect visit record`
- Spec: [0017](../specs/0017-visits-operations-ui/index.md), assumed decision
  (spec 0017), built to the Figma model, owes ratification.
- [x] Build it: `/develop visit record`
- Code in `features/visits/` and `app/(admin)/visits/`.

### 21. Incident log management

Incidents escalated past the supervisor, resolved and documented by the Clinical
Manager. **Done when:** the queue shows escalated and overdue incidents with
Critical in red and High in amber; status, severity, date, and patient filters
combine; the detail shows the full chain (carer, supervisor, admin); resolving
needs a 20 char note and a resolution status; Referred to External Authority
requires an authority name; resolved incidents can generate a report PDF.

- [ ] `/develop incident log management`

### 22. eMAR audit

A read only audit of every medication record, with exports for regulators.
**Done when:** a date range is required; the table shows all FRD columns; Missed
and Refused rows show amber; filters combine; the detail shows reasons and
supervisor notes, with the Returned reason inline; PDF and CSV export work; no
edit control exists anywhere; the empty state uses the FRD wording.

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
updates live; device offline alerts reach the alert center.

- [ ] `/develop safe ranges & device status`
