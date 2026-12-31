import { differenceInYears, parseISO } from "date-fns";

import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    Author,
    CareNeed,
    CarePlan,
    CareRequest,
    CareTask,
    CognitionLevel,
    ConsentState,
    DoseFrequency,
    Gender,
    MobilityLevel,
    MobilitySupport,
    Patient,
    PatientStatus,
    Route,
    Severity,
    VisitDuration,
    VisitFrequency,
    Weekday,
} from "@/features/patients/types";
import type { ConsentType } from "@/features/compliance/stubs/consent";

/* The words and tones behind each patient value (spec 0031). */

export const PATIENT_STATUS: Record<PatientStatus, StatusStyle> = {
    CARE_ACTIVE: { label: "Care Active", tone: "success" },
    AWAITING_ASSESSMENT: { label: "Awaiting Assessment", tone: "warning" },
    CARE_PLAN_REQUIRED: { label: "Care Plan Required", tone: "info" },
    INACTIVE: { label: "Inactive Care", tone: "neutral" },
};
export const PLAN_STATUS: Record<CarePlan["status"], StatusStyle> = {
    DRAFT: { label: "Draft", tone: "neutral" },
    APPROVED: { label: "Approved", tone: "success" },
};
export const VISIT_STATUS: Record<"COMPLETED" | "MISSED", StatusStyle> = {
    COMPLETED: { label: "Completed", tone: "success" },
    MISSED: { label: "Missed", tone: "danger" },
};
export const FAMILY_STATUS: Record<"REGISTERED" | "PENDING", StatusStyle> = {
    REGISTERED: { label: "Registered", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
};
export const CONSENT_STATE: Record<ConsentState, StatusStyle> = {
    GRANTED: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
    PENDING: { label: "Pending", tone: "warning" },
};
export const REQUEST_STATUS: Record<CareRequest["status"], StatusStyle> = {
    PENDING: { label: "Awaiting assessment", tone: "warning" },
    APPROVED: { label: "Approved", tone: "success" }, // ASSUMED: not drawn
    DECLINED: { label: "Declined", tone: "danger" }, // ASSUMED: not drawn
};
export const SEVERITY: Record<Severity, StatusStyle> = {
    HIGH: { label: "High severity", tone: "danger" },
    MODERATE: { label: "Moderate severity", tone: "warning" },
    LOW: { label: "Low severity", tone: "info" },
};
export const severityStyle = (severity: Severity | null): StatusStyle =>
    severity
        ? SEVERITY[severity]
        : { label: "Severity not recorded", tone: "neutral" };
/** The short words the allergy form's select uses. */
export const SEVERITY_LEVEL: Record<Severity, string> = {
    HIGH: "High",
    MODERATE: "Moderate",
    LOW: "Low",
};
export const MOBILITY_LEVEL: Record<MobilityLevel, StatusStyle> = {
    INDEPENDENT: { label: "Independent", tone: "success" },
    SOME: { label: "Requires some assistance", tone: "warning" },
    FULL: { label: "Requires full assistance", tone: "danger" },
    BED_BOUND: { label: "Bed bound", tone: "danger" },
}; // ASSUMED: the Figma shows only "Requires some assistance"
export const COGNITION_LEVEL: Record<CognitionLevel, StatusStyle> = {
    ORIENTED: { label: "Fully oriented", tone: "success" },
    OCCASIONAL: { label: "Occasionally disoriented", tone: "warning" },
    FREQUENT: { label: "Frequently disoriented", tone: "danger" },
    SEVERE: { label: "Severely impaired", tone: "danger" },
}; // ASSUMED: the Figma shows only the two disoriented levels

export const GENDERS: Record<Gender, string> = {
    FEMALE: "Female",
    MALE: "Male",
};
export const AUTHORS: Record<Author, string> = {
    CLINICIAN: "Clinician-authored",
    PATIENT: "Patient-authored",
};
export const VISIT_FREQUENCY: Record<VisitFrequency, string> = {
    DAILY: "Daily",
    WEEKLY: "Weekly",
    TWICE_WEEKLY: "Twice a week",
    THREE_WEEKLY: "Three times a week",
    CUSTOM: "Custom frequency",
};
/** How many visit days each frequency takes. Null asks for at least one. */
export const DAYS_NEEDED: Record<VisitFrequency, number | null> = {
    DAILY: 0,
    WEEKLY: 1,
    TWICE_WEEKLY: 2,
    THREE_WEEKLY: 3,
    CUSTOM: null,
};
export const WEEKDAYS: Record<Weekday, string> = {
    MON: "Monday",
    TUE: "Tuesday",
    WED: "Wednesday",
    THU: "Thursday",
    FRI: "Friday",
    SAT: "Saturday",
    SUN: "Sunday",
};
export const VISIT_DURATION: Record<VisitDuration, string> = {
    "60": "1 hour",
    "90": "1 hour 30 minutes",
    "120": "2 hours",
    "150": "2 hours 30 minutes",
    "180": "3 hours",
    CUSTOM: "Custom duration",
};
export const CARE_NEEDS: Record<CareNeed, string> = {
    BATHING: "Bathing",
    GROOMING: "Grooming",
    MEAL_ASSISTANCE: "Meal assistance",
    DRESSING: "Dressing",
    TOILETING: "Toileting",
    OTHER: "Other",
};
export const MANDATORY_TASKS = {
    MEDICATION: "Medication support",
    BIOMETRICS: "Check biometrics",
    MOBILITY: "Mobility support",
    PERSONAL_CARE: "Personal care support",
} as const;
export const OPTIONAL_TASKS = {
    COMPANIONSHIP: "Offer companionship",
    MEALS: "Meal assistance",
} as const;
/** ASSUMED: the Figma suggests the same tasks whatever needs are chosen. */
export const SUGGESTED_TASKS = [
    ...Object.keys(MANDATORY_TASKS),
    ...Object.keys(OPTIONAL_TASKS),
] as CareTask[];
/** The plan's tasks that are in `labels`, as "A, B and C". */
export const taskNames = (
    tasks: readonly CareTask[],
    labels: Partial<Record<CareTask, string>>,
) => listText(tasks.flatMap(task => labels[task] ?? []));
export const MOBILITY_SUPPORT: Record<MobilitySupport, string> = {
    INDEPENDENT: "Independent",
    ASSISTANCE: "Requires assistance",
    FULL: "Full mobility support",
    OTHER: "Other",
};
export const ROUTES: Record<Route, string> = {
    ORAL: "Oral",
    TOPICAL: "Topical",
    INHALATION: "Inhalation",
};
export const DOSE_FREQUENCY: Record<DoseFrequency, string> = {
    ONCE: "Once daily",
    TWICE: "Twice daily",
    THREE_TIMES: "Three times daily",
    AS_PRESCRIBED: "As prescribed",
};
export const PATIENT_CONSENTS: Record<
    ConsentType,
    { title: string; text: string }
> = {
    CARE: {
        title: "Care Consent",
        text: "Clinical care delivery & scheduled home visits",
    },
    NDPR_DATA_SHARING: {
        title: "NDPR Data Sharing Consent",
        text: "External laboratories, pharmacies & specialist referrals",
    },
    DEVICE_DATA: {
        title: "Device / Data Integration Consent",
        text: "Linked wearables & RPM telemetry feeds",
    },
};
export const RELATIONSHIPS = [
    "Spouse",
    "Wife",
    "Husband",
    "Daughter",
    "Son",
    "Sister",
    "Brother",
    "Friend",
    "Other",
]; // ASSUMED: the Figma lists the first of these only
export const NO_CONDITIONS = "No known medical conditions";
export const CONDITIONS = [
    "Diabetes",
    "Hypertension",
    "Asthma",
    "Parkinson's Disease",
    "Heart Disease",
    "Arthritis",
    "Stroke",
    "Epilepsy",
    "Kidney Disease",
    NO_CONDITIONS,
    "Cancer",
    "Chronic Obstructive Pulmonary Disease (COPD)",
    "Dementia",
    "Other",
];
/** "No known" and a named condition cannot both hold, so the newer one wins. */
export const soleCondition = (next: string[], before: readonly string[]) => {
    if (!next.includes(NO_CONDITIONS) || next.length === 1) return next;
    return before.includes(NO_CONDITIONS)
        ? next.filter(name => name !== NO_CONDITIONS)
        : [NO_CONDITIONS];
};
export const MOBILITY_AIDS = [
    "Walking stick",
    "Crutches",
    "Walker / Walking frame",
    "Wheelchair",
    "Assistance from another person",
    "Other",
];
export const DISCHARGE_REASONS = [
    "Care no longer required",
    "Patient or family request",
    "Transfer to another care provider",
    "Patient deceased",
    "Other",
];

/** `{ MALE: "Male" }` as select, radio or checkbox options. */
export const optionsOf = <Key extends string>(labels: Record<Key, string>) =>
    (Object.keys(labels) as Key[]).map(value => ({
        value,
        label: labels[value],
    }));
export const styleOptions = <Key extends string>(
    styles: Record<Key, StatusStyle>,
) =>
    (Object.keys(styles) as Key[]).map(value => ({
        value,
        label: styles[value].label,
    }));
export const textOptions = (values: readonly string[]) =>
    values.map(value => ({ value, label: value }));

/** ["A", "B", "C"] as "A, B and C". */
export const listText = (items: readonly string[]) =>
    items.length < 2
        ? items.join("")
        : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

export const fullName = (p: Pick<Patient, "firstName" | "lastName">) =>
    `${p.firstName} ${p.lastName}`;

export const ageOf = (birthDate: string, now = new Date()) =>
    differenceInYears(now, parseISO(birthDate));

export const maskNin = (nin: string) => `**** **** ${nin.slice(-4)}`;

/** "1 device", "2 devices". */
export const plural = (n: number, one: string, many = `${one}s`) =>
    `${n} ${n === 1 ? one : many}`;

export const consentState = (
    patient: Pick<Patient, "consents">,
    type: ConsentType,
) => patient.consents.find(event => event.type === type) ?? null;

export const visitDays = (plan: Pick<CarePlan, "frequency" | "days">) =>
    plan.frequency === "DAILY"
        ? "Every day"
        : plan.days.map(day => WEEKDAYS[day]).join(", ");

export const minutesOf = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

/** What a draft changed from the version before it, as short lines. */
export function planChanges(next: CarePlan, before: CarePlan): string[] {
    const lines: string[] = [];
    const compare = (label: string, from: string, to: string) => {
        if (from !== to) lines.push(`${label}: ${from} → ${to}`);
    };
    const differs = (label: string, from: unknown, to: unknown) => {
        if (JSON.stringify(from) !== JSON.stringify(to))
            lines.push(`${label} updated`);
    };
    compare(
        "Visit frequency",
        VISIT_FREQUENCY[before.frequency].toLowerCase(),
        VISIT_FREQUENCY[next.frequency].toLowerCase(),
    );
    compare("Visit days", visitDays(before), visitDays(next));
    compare(
        "Visit time",
        `${before.startTime} to ${before.endTime}`,
        `${next.startTime} to ${next.endTime}`,
    );
    differs(
        "Care needs",
        [
            before.summary,
            before.personalCare,
            before.personalCareNotes,
            before.dietary,
        ],
        [next.summary, next.personalCare, next.personalCareNotes, next.dietary],
    );
    differs("Care tasks", before.tasks, next.tasks);
    differs(
        "Mobility support",
        [before.mobility, before.mobilityNotes],
        [next.mobility, next.mobilityNotes],
    );
    differs(
        "Care team",
        [before.carers, before.supervisor],
        [next.carers, next.supervisor],
    );
    // Ids are made when a medication is added, so only the content counts.
    const doses = (plan: CarePlan) =>
        plan.medications.map(dose => ({ ...dose, id: "" }));
    differs("Medication schedule", doses(before), doses(next));
    return lines;
}

/** "+2348101234567" as "+234 810 123 4567". */
export const formatPhone = (phone: string) =>
    phone.replace(/^(\+234)(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3 $4");
