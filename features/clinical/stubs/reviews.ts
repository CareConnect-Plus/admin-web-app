/*
 * Placeholder clinical review schedules, one per patient. No endpoint serves
 * these yet, so every value is a stub (spec 0011).
 */

import {
    CLINICAL_PATIENTS,
    type ClinicalPatient,
    type ClinicalPerson,
} from "@/features/clinical/stubs/people";

export type ReviewCycle = "TWO_WEEK" | "MONTHLY" | "QUARTERLY" | "ANNUALLY";
export type ReviewStatus = "UPCOMING" | "DUE_SOON" | "OVERDUE" | "COMPLETED";

export const REVIEW_CYCLES: Record<
    ReviewCycle,
    { label: string; card: string }
> = {
    TWO_WEEK: { label: "2-week", card: "2-Week" },
    MONTHLY: { label: "Monthly", card: "Monthly" },
    QUARTERLY: { label: "Quarterly", card: "Quarterly" },
    ANNUALLY: { label: "Annually", card: "Annually" },
};

/** ASSUMED: the overdue alert threshold range, in days past the due date. */
export const OVERDUE_DAYS = { min: 1, max: 30 };
/** ASSUMED: the shortest completion note "Mark as complete" accepts. */
export const REVIEW_NOTE_MIN = 20;
export const REVIEW_NOTE_MAX = 2000;

export type ReviewEvent = { title: string; at: string; by: string };

export type ReviewSchedule = {
    id: string;
    patient: ClinicalPatient;
    status: ReviewStatus;
    cycle: ReviewCycle;
    lastReviewAt: string | null;
    nextDueAt: string;
    overdueAfterDays: number;
    notes: string | null;
    completionNote: string | null;
    completedBy: ClinicalPerson | null;
    completedAt: string | null;
    /** Newest first. */
    events: ReviewEvent[];
};

const SUPERVISOR: ClinicalPerson = {
    name: "Regina Nwosu",
    role: "Supervisor",
    avatarUrl: null,
}; // STUB:

const COMPLETION_NOTE =
    "Patient's current health status, care needs, and medication records have been reviewed. Existing care arrangements were assessed, and any necessary updates have been documented for continued monitoring."; // STUB:

const day = (iso: string) => `${iso}T09:00:00+01:00`;

type Seed = [
    id: string,
    patient: number,
    status: ReviewStatus,
    cycle: ReviewCycle,
    last: string,
    next: string,
];

const SEEDS: Seed[] = [
    ["rev-124", 7, "UPCOMING", "TWO_WEEK", "2026-12-02", "2026-12-16"], // STUB:
    ["rev-123", 5, "OVERDUE", "MONTHLY", "2026-11-05", "2026-12-05"], // STUB:
    ["rev-122", 6, "DUE_SOON", "QUARTERLY", "2026-09-10", "2026-12-10"], // STUB:
    ["rev-121", 4, "COMPLETED", "MONTHLY", "2026-11-01", "2026-12-01"], // STUB:
    ["rev-120", 0, "UPCOMING", "TWO_WEEK", "2026-12-02", "2026-12-16"], // STUB:
    ["rev-119", 2, "COMPLETED", "MONTHLY", "2026-11-20", "2026-12-20"], // STUB:
    ["rev-118", 1, "OVERDUE", "TWO_WEEK", "2026-11-18", "2026-12-02"], // STUB:
];

const cycleLabel = (c: ReviewCycle) => REVIEW_CYCLES[c].label;

export const REVIEWS_STUB: ReviewSchedule[] = SEEDS.map(
    ([id, patient, status, cycle, last, next]) => {
        const done = status === "COMPLETED";
        const previous: ReviewEvent = {
            title: `${cycleLabel(cycle)} review completed`,
            at: `${last}T08:43:00+01:00`,
            by: SUPERVISOR.name,
        };
        const completedAt = "2026-12-08T14:32:00+01:00"; // STUB:
        return {
            id,
            patient: CLINICAL_PATIENTS[patient],
            status,
            cycle,
            lastReviewAt: day(last),
            nextDueAt: day(next),
            overdueAfterDays: 2, // STUB:
            notes: null,
            completionNote: done ? COMPLETION_NOTE : null,
            completedBy: done ? SUPERVISOR : null,
            completedAt: done ? completedAt : null,
            events: done
                ? [
                      {
                          title: `${cycleLabel(cycle)} review completed`,
                          at: completedAt,
                          by: SUPERVISOR.name,
                      },
                      previous,
                  ]
                : [previous],
        };
    },
);

export const findReview = (id: string) => REVIEWS_STUB.find(r => r.id === id);
