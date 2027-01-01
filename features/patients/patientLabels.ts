import { differenceInYears, parseISO } from "date-fns";

import type { StatusStyle } from "@/features/finance/components/FinanceBits";
import type {
    CareNeed,
    CareRequest,
    CareTask,
    CognitionLevel,
    Consent,
    DeviceType,
    DischargeReason,
    FamilyMember,
    FamilyRelationship,
    Gender,
    MobilityLevel,
    MobilitySupport,
    PatientStatus,
    PlanStatus,
    Route,
    Severity,
    VisitDuration,
    VisitFrequency,
    Weekday,
    WithdrawMethod,
} from "@/features/patients/types";
import { humanizeEnum } from "@/lib/format";

/* The words and tones behind each patient value (spec 0031). */

const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The key a wire value stands for, or null. Many wire fields are open strings,
 * so this takes the key or its words, in any case: "ORAL", "Oral".
 */
export const keyOf = <Key extends string>(
    words: Record<Key, string | StatusStyle>,
    value: string | null | undefined,
): Key | null => {
    if (!value) return null;
    const keys = Object.keys(words) as Key[];
    return (
        keys.find(key => {
            const word = words[key];
            return [key, typeof word === "string" ? word : word.label]
                .map(plain)
                .includes(plain(value));
        }) ?? null
    );
};
/** A wire value's badge. One this file does not know still reads well. */
export const styleOf = <Key extends string>(
    styles: Record<Key, StatusStyle>,
    value: string | null | undefined,
): StatusStyle => {
    const key = keyOf(styles, value);
    if (key) return styles[key];
    return { label: value ? humanizeEnum(value) : "Unknown", tone: "neutral" };
};
/** A wire value's words, or the value itself when it is free text. */
export const wordOf = <Key extends string>(
    words: Record<Key, string>,
    value: string | null | undefined,
): string => {
    const key = keyOf(words, value);
    return key ? words[key] : (value ?? "");
};

export const PATIENT_STATUS: Record<PatientStatus, StatusStyle> = {
    CARE_ACTIVE: { label: "Care Active", tone: "success" },
    AWAITING_ASSESSMENT: { label: "Awaiting Assessment", tone: "warning" },
    CARE_PLAN_REQUIRED: { label: "Care Plan Required", tone: "info" },
    INACTIVE_CARE: { label: "Inactive Care", tone: "neutral" },
};
export const PLAN_STATUS: Record<PlanStatus, StatusStyle> = {
    DRAFT: { label: "Draft", tone: "neutral" },
    ACTIVE: { label: "Approved", tone: "success" },
    SUPERSEDED: { label: "Superseded", tone: "neutral" },
    ENDED: { label: "Ended", tone: "neutral" },
};
/** ASSUMED: any status but the first two. The API sends every visit status. */
export const VISIT_STATUS: Record<string, StatusStyle> = {
    COMPLETED: { label: "Completed", tone: "success" },
    MISSED: { label: "Missed", tone: "danger" },
    SCHEDULED: { label: "Scheduled", tone: "info" },
    IN_PROGRESS: { label: "In progress", tone: "info" },
    CANCELLED: { label: "Cancelled", tone: "neutral" },
};
export const FAMILY_STATUS: Record<FamilyMember["status"], StatusStyle> = {
    REGISTERED: { label: "Registered", tone: "success" },
    PENDING: { label: "Pending", tone: "warning" },
    REVOKED: { label: "Revoked", tone: "neutral" },
};
export const CONSENT_STATE: Record<Consent["status"], StatusStyle> = {
    ACTIVE: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
    PENDING_REVIEW: { label: "Pending review", tone: "warning" },
    NOT_CAPTURED: { label: "Pending", tone: "warning" },
};
/** What a history entry records. */
export const CONSENT_EVENT: Record<"GRANTED" | "WITHDRAWN", StatusStyle> = {
    GRANTED: { label: "Granted", tone: "success" },
    WITHDRAWN: { label: "Withdrawn", tone: "danger" },
};
export const DOWNSTREAM: Record<"RUNNING" | "SUSPENDED", string> = {
    RUNNING: "Running",
    SUSPENDED: "Suspended",
};
export const WITHDRAW_METHODS: Record<WithdrawMethod, string> = {
    DIGITAL: "Digital",
    IN_PERSON: "In-person",
};
export const REQUEST_STATUS: Record<CareRequest["status"], StatusStyle> = {
    PENDING: { label: "Awaiting assessment", tone: "warning" },
    APPROVED: { label: "Approved", tone: "success" }, // ASSUMED: not drawn
    DECLINED: { label: "Declined", tone: "danger" }, // ASSUMED: not drawn
};
/** The Figma's words for the API's SEVERE and MILD. */
export const SEVERITY: Record<Severity, StatusStyle> = {
    SEVERE: { label: "High severity", tone: "danger" },
    MODERATE: { label: "Moderate severity", tone: "warning" },
    MILD: { label: "Low severity", tone: "info" },
};
export const severityStyle = (severity: string | null): StatusStyle =>
    severity
        ? styleOf(SEVERITY, severity)
        : { label: "Severity not recorded", tone: "neutral" };
/** The short words the allergy form's select uses. */
export const SEVERITY_LEVEL: Record<Severity, string> = {
    SEVERE: "High",
    MODERATE: "Moderate",
    MILD: "Low",
};
/* The health profile keeps these two as free text. ASSUMED: the words below. */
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
export const VISIT_FREQUENCY: Record<VisitFrequency, string> = {
    DAILY: "Daily",
    WEEKLY: "Weekly",
    TWICE_WEEKLY: "Twice a week",
    THREE_WEEKLY: "Three times a week",
    CUSTOM: "Custom frequency",
};
/** ASSUMED: what the API calls each one. Its only example is "Weekly". */
export const WIRE_FREQUENCY: Record<VisitFrequency, string> = {
    DAILY: "Daily",
    WEEKLY: "Weekly",
    TWICE_WEEKLY: "Twice weekly",
    THREE_WEEKLY: "Three times weekly",
    CUSTOM: "Custom",
};
export const visitFrequencyText = (value: string | undefined) => {
    const key = keyOf(WIRE_FREQUENCY, value);
    return key ? VISIT_FREQUENCY[key] : (value ?? "");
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
    REQUIRES_ASSISTANCE: "Requires assistance",
    FULL_MOBILITY_SUPPORT: "Full mobility support",
    OTHER: "Other",
};
export const ROUTES: Record<Route, string> = {
    ORAL: "Oral",
    TOPICAL: "Topical",
    INHALATION: "Inhalation",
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
export const FAMILY_RELATIONSHIPS: Record<FamilyRelationship, string> = {
    SPOUSE: "Spouse",
    PARENT: "Parent",
    SON: "Son",
    DAUGHTER: "Daughter",
    BROTHER: "Brother",
    SISTER: "Sister",
    GRANDCHILD: "Grandchild",
    FRIEND: "Friend",
    OTHER: "Other",
};
/** The API refuses a third person (`FAMILY_LIMIT_REACHED`). */
export const FAMILY_LIMIT = 2;
export const DEVICE_TYPES: Record<DeviceType, string> = {
    BLOOD_PRESSURE_MONITOR: "Blood pressure monitor",
    GLUCOSE_METER: "Glucose meter",
    PULSE_OXIMETER: "Pulse oximeter",
    THERMOMETER: "Thermometer",
    WEIGHT_SCALE: "Weight scale",
};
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
export const DISCHARGE_REASONS: Record<DischargeReason, string> = {
    CARE_NO_LONGER_REQUIRED: "Care no longer required",
    PATIENT_OR_FAMILY_REQUEST: "Patient or family request",
    TRANSFER_TO_ANOTHER_PROVIDER: "Transfer to another care provider",
    PATIENT_DECEASED: "Patient deceased",
    OTHER: "Other",
};

const PLAN_FIELDS: Record<string, string> = {
    needsSummary: "Care needs summary",
    personalCare: "Personal care requirements",
    personalCareNote: "Care tasks or personal care notes",
    mobilitySupport: "Mobility support",
    mobilityNotes: "Mobility notes",
    dietaryRequirements: "Dietary requirements",
    routine: "Visit routine",
    medications: "Medication schedule",
};
/**
 * What changed between two care plan versions: "Visit routine updated".
 * ASSUMED: the API names the plan's own fields, maybe with a path after them.
 */
export const planChanges = (changedFields: readonly string[]) => [
    ...new Set(
        changedFields.map(field => {
            const [name] = field.replace(/^plan\./, "").split(/[.[]/);
            const words =
                PLAN_FIELDS[name] ??
                humanizeEnum(name.replace(/([a-z])([A-Z])/g, "$1 $2"));
            return `${words} updated`;
        }),
    ),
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

export const ageOf = (birthDate: string, now = new Date()) =>
    differenceInYears(now, parseISO(birthDate));

/** The mask the API sends, in the Figma's groups. Only the last 4 are kept. */
export const maskNin = (nin: string) => `**** **** ${nin.slice(-4)}`;

/** Words for a value the record may not have. */
export const orNotProvided = (value: string | null | undefined) =>
    value?.trim() || "Not provided";

/** "1 device", "2 devices". */
export const plural = (n: number, one: string, many = `${one}s`) =>
    `${n} ${n === 1 ? one : many}`;

export const minutesOf = (time: string) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
};

/** "+2348101234567" as "+234 810 123 4567". */
export const formatPhone = (phone: string) =>
    phone.replace(/^(\+234)(\d{3})(\d{3})(\d{4})$/, "$1 $2 $3 $4");
