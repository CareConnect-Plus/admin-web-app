# Scope: CareConnect Admin Web Portal

The back office for CareConnect (Oxford Healthplus). It lets admins verify
carers, manage accounts and roles, approve patient intake, oversee live visits
and incidents, run finance and payroll, and produce compliance reporting. It
serves seven admin roles, from Super Admin down to Read Only Viewer. This scope
covers the frontend only, built from the Admin FRD v1.0.

**Build approach:** Tracer Bullet (prove one real thread through every layer
first, then thicken it one strand at a time, each end to end). **Workflow:**
Beta (after `/develop`, run `/check verify` then `/test`). Features that touch
auth, permissions, money, or keys are tagged `· GA`, which adds a fresh model
`/check review` and `/document`. **Deadline:** everything by the end of January
2027 (about 9 weeks, one developer). Slices are ordered so that if time runs
short, the later ones slip, not the core. **Backend:** in progress, no contract
yet. Each feature is built against a typed mock (feature 3) and switched to the
real endpoint when it lands. Backend dependencies in FRD section 2.2 (NIN/BVN,
gateways, FX feed, BLE devices, audit log store) block sign off, not frontend
build. **Accessibility:** WCAG 2.2 AA is part of every feature's done line
through the design system (feature 1).

_These are recommendations to keep your build orderly, not requirements. Skip
anything that does not fit: if you already know how to build a feature, use
`/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| #   | Feature                           | Phase      | Status      |
| --- | --------------------------------- | ---------- | ----------- |
| A   | Stack & scaffold                  | Foundation | existing    |
| B   | Coding standards & tooling        | Foundation | existing    |
| 1   | Design system & UI foundation     | Foundation | in-progress |
| 2   | Domain types & API contracts      | Foundation | done        |
| 3   | API client & mock layer           | Foundation | done        |
| 4   | Permissions & route guarding      | Foundation | done        |
| 5   | Admin sign in with TOTP           | Slice 1    | in-progress |
| 6   | App shell & role aware navigation | Slice 1    | done        |
| 7   | KYC queue                         | Slice 1    | planned     |
| 8   | KYC submission review & decision  | Slice 1    | planned     |
| 9   | User directory                    | Slice 2    | planned     |
| 10  | User profile & account actions    | Slice 2    | planned     |
| 11  | Session safeguards                | Slice 3    | planned     |
| 12  | Role management                   | Slice 3    | done        |
| 13  | Admin accounts                    | Slice 3    | in-progress |
| 14  | Supervisor assignment & teams     | Slice 4    | planned     |
| 15  | Intake assessment review          | Slice 5    | planned     |
| 16  | Subscription plan configuration   | Slice 5    | in-progress |
| 17  | Realtime updates & admin alerts   | Slice 6    | planned     |
| 18  | Incident map & visit panel        | Slice 6    | in-progress |
| 19  | Visit record                      | Slice 6    | in-progress |
| 20  | Export & download pattern         | Slice 6    | planned     |
| 21  | Incident log management           | Slice 6    | planned     |
| 22  | eMAR audit                        | Slice 6    | planned     |
| 23  | Carer matching                    | Slice 6    | planned     |
| 24  | Safe ranges & device status       | Slice 6    | planned     |
| 25  | Financial overview & wallets      | Slice 7    | planned     |
| 26  | Payroll review & disbursement     | Slice 7    | dropped     |
| 27  | FX rates & margins                | Slice 7    | planned     |
| 28  | Payment gateway management        | Slice 7    | planned     |
| 29  | Audit log viewer                  | Slice 8    | in-progress |
| 30  | Compliance reports                | Slice 8    | planned     |
| 31  | Analytics dashboards              | Slice 8    | in-progress |
| 32  | Support tickets                   | Slice 9    | in-progress |
| 33  | System configuration              | Slice 9    | in-progress |
| 34  | Role editing extras               | Slice 3    | planned     |
| 35  | Session management                | Slice 3    | in-progress |
| 36  | Tenant settings access            | Slice 3    | in-progress |
| 37  | People & Care                     | Slice 5    | in-progress |
| 38  | Red Zone alerts                   | Slice 6    | planned     |
| 39  | Tenant management                 | Slice 3    | in-progress |
| 40  | Clinical management               | Slice 6    | in-progress |
| 41  | Tenant finance                    | Slice 7    | in-progress |
| 42  | Admin profile                     | Slice 3    | in-progress |
| 43  | Staff management                  | Slice 3    | in-progress |
| 44  | Compliance module                 | Slice 8    | in-progress |
| 45  | Reports module                    | Slice 8    | in-progress |
| 46  | Organization profile              | Slice 3    | in-progress |
| 47  | Platform communications           | Slice 9    | in-progress |
| 48  | Regulatory & Compliance settings  | Slice 9    | in-progress |
| 49  | Training & LMS                    | Slice 8    | in-progress |

## Epics

- [Foundations](foundations.md): A, B, 1 to 4, plus the shared patterns 17
  (realtime and alerts) and 20 (exports). 2 existing, 4 in progress, 2 planned.
- [Access & people](access.md): 5 to 14, 34 to 36, 39, 42, 43 and 46, sign in
  through supervisors (FRD F-AD-01 to 05). 2 done, 8 in progress, 7 planned.
- [Intake & clinical](care.md): 15, 16, 18, 19, 21 to 24, 37, 38 and 40 (FRD
  F-AD-06 to 12). 5 in progress, 6 planned.
- [Finance](finance.md): 25 to 28 and 41 (FRD F-AD-13 to 16). 1 in progress, 3
  planned, 1 dropped.
- [Oversight](oversight.md): 29 to 33, 44, 45 and 47 to 49, audit, reports,
  analytics, support, configuration, compliance, platform communications,
  training (FRD F-AD-17 to 21). 9 in progress, 1 planned.

## Suggested pace (a rough guide against the deadline)

| Weeks  | Dates            | Phases                                       |
| ------ | ---------------- | -------------------------------------------- |
| 1 to 2 | Dec 1 to Dec 14  | Foundations, Slice 1                         |
| 3      | Dec 15 to Dec 21 | Slices 2 and 3                               |
| 4      | Dec 22 to Jan 4  | Slices 4 and 5 (holiday weeks, plan lightly) |
| 5 to 6 | Jan 5 to Jan 18  | Slice 6                                      |
| 7      | Jan 19 to Jan 25 | Slice 7                                      |
| 8 to 9 | Jan 26 to Jan 31 | Slices 8 and 9                               |

Slice 6 (clinical) and Slice 7 (finance) carry the most risk. If you fall
behind, the first candidates to trim are analytics drill downs (31), carer
matching polish (23), and visit record biometrics (19).

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose
label ends with `(spec)`. Skills locate it by that `(spec)` suffix, never by an
exact label. Every other box is an execution box and `/architect` never ticks
one.

**Feature lifecycle**: the scope updates as a feature moves:

| State                        | Set by                                         | The feature shows                                                                                             |
| ---------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `planned` · needs a decision | `/scope`                                       | one box: `Design it (spec): /architect <feature>`                                                             |
| `in-progress` (designed)     | `/architect` at spec capture                   | `Design it` ticked; spec linked; `Build it: /develop <feature>` + 2 to 5 milestones; the tier's closing boxes |
| `in-progress` (building)     | `/develop`                                     | milestone boxes tick one by one; code pointer filled                                                          |
| `in-progress` (verified)     | `/check verify`                                | `Build it` + milestones ticked; `Verify it` ticked                                                            |
| `done`                       | you, when you decide it is; `/sync` reconciles | the tier's last stage (Beta and GA: after `/test`) is the suggested point to call it done                     |

- **Next step** = the first unticked box.
- **needs a decision** = run `/architect` first; otherwise go straight to
  `/develop`. The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here.** The scope
  carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` (there before
  this workflow) and `dropped` (taken out of scope, kept for history).
- **Workflow tier tag** beside a heading (e.g. `· GA`) sets that one feature's
  rigor; no tag means Beta.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by
  `/architect`, the code path by `/develop`.
