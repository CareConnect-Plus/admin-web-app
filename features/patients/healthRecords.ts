import {
    parseTimes,
    readDays,
    readTimes,
    takesDays,
    takesTimes,
} from "@/features/patients/doses";
import type {
    RecordKind,
    RecordValues,
} from "@/features/patients/hooks/useHealthRecordController";
import {
    COGNITION_LEVEL,
    keyOf,
    MOBILITY_LEVEL,
    SEVERITY,
} from "@/features/patients/patientLabels";
import type {
    Allergy,
    AllergyInput,
    HealthProfile,
    HealthStatus,
    HealthStatusInput,
    Medication,
    MedicationInput,
    PatientUpdate,
    Severity,
} from "@/features/patients/types";

/* Health profile dialogs to wire bodies and back (spec 0031 AC-6, AC-7). */

/** Days travel through a dialog as one text: "MON,THU". */
const splitDays = (text: string | undefined) =>
    (text ?? "").split(",").filter(Boolean);

export const doseFields = ({ frequency, times, days }: RecordValues) => ({
    frequency,
    times: takesTimes(frequency) ? parseTimes(times ?? "") : [],
    days: takesDays(frequency) ? splitDays(days) : [],
});

/** What no dialog asks for (route, dates) is sent back as it was. */
export function toMedicationInput(
    values: RecordValues,
    before?: Medication,
): MedicationInput {
    const { frequency, times, days } = doseFields(values);
    return {
        name: values.name,
        dosage: values.dosage,
        frequency,
        times,
        // Null on the wire keeps the days, so always say which.
        daysOfWeek: days,
        route: before?.route ?? undefined,
        instructions: (values.notes || before?.instructions) ?? undefined,
        startDate: before?.startDate ?? undefined,
        endDate: before?.endDate ?? undefined,
        reason: values.reason || undefined,
    };
}

export const toAllergyInput = (
    values: RecordValues,
    before?: Allergy,
): AllergyInput => ({
    name: values.name,
    reaction: values.reaction,
    severity: values.severity as Severity,
    notes: (values.notes || before?.notes) ?? undefined,
    reason: values.reason || undefined,
});

/**
 * Mobility and cognition are one call, so the one not being changed goes back
 * as it is. ASSUMED: both are saved as the words the screen shows.
 */
export const toStatusInput = (
    values: RecordValues,
    before: HealthStatus,
): HealthStatusInput => ({
    mobilityStatus: values.mobility
        ? MOBILITY_LEVEL[values.mobility as keyof typeof MOBILITY_LEVEL].label
        : (before.mobilityStatus ?? ""),
    cognitionStatus: values.cognition
        ? COGNITION_LEVEL[values.cognition as keyof typeof COGNITION_LEVEL]
              .label
        : (before.cognitionStatus ?? ""),
    reason: values.reason,
});

/** What a dialog starts with when it changes something on the record. */
export const medicationValues = (item: Medication): RecordValues => ({
    name: item.name,
    dosage: item.dosage ?? "",
    frequency: item.frequency ?? "",
    times: readTimes(item.doseTimes).join(", "),
    days: readDays(item.daysOfWeek).join(","),
});
export const allergyValues = (item: Allergy): RecordValues => ({
    name: item.name,
    reaction: item.reaction ?? "",
    severity: keyOf(SEVERITY, item.severity) ?? "",
});
export const statusValues = (
    kind: Extract<RecordKind, "mobility" | "cognition">,
    status: HealthStatus,
): RecordValues =>
    kind === "mobility"
        ? { mobility: keyOf(MOBILITY_LEVEL, status.mobilityStatus) ?? "" }
        : { cognition: keyOf(COGNITION_LEVEL, status.cognitionStatus) ?? "" };

/** The newest change to the profile, whatever order the history comes in. */
export const lastChange = ({ history }: HealthProfile) =>
    history.reduce<HealthProfile["history"][number] | null>(
        (newest, item) => (newest && newest.at >= item.at ? newest : item),
        null,
    );

/** One side of a patient update, as the review sheet shows it. */
export type UpdateSide = {
    name: string;
    severity: string | null;
    /** The other values, as "Dosage: 5 mg". */
    lines: [label: string, value: string][];
};

const LABELS: Record<string, string> = {
    reaction: "Reported reaction",
    dosage: "Dosage",
    frequency: "Frequency",
    doseTimes: "Times",
    times: "Times",
    daysOfWeek: "Days",
    route: "Route",
    instructions: "Instructions",
    notes: "Notes",
};
/** Only values with a label count, so an id or a key never shows as text. */
const toSide = (fallback: string, values: Record<string, unknown>) => ({
    name: typeof values.name === "string" ? values.name : fallback,
    severity: typeof values.severity === "string" ? values.severity : null,
    lines: Object.entries(LABELS).flatMap(([key, label]) => {
        const value = values[key];
        const text = Array.isArray(value) ? value.join(", ") : value;
        return typeof text === "string" && text.trim()
            ? [[label, text] as [string, string]]
            : [];
    }),
});

/**
 * A patient update beside the record it would change. ASSUMED: `proposed` uses
 * the record's own field names; the contract does not say. Anything it leaves
 * out stays as the record has it.
 */
export function compareUpdate(
    update: PatientUpdate,
    health: HealthProfile,
): { current: UpdateSide | null; proposed: UpdateSide } {
    const record = [
        ...health.allergies,
        ...health.medications,
        ...health.conditions,
    ].find(item => item.id !== null && item.id === update.targetId);
    const fallback = record?.name ?? update.summary ?? "Patient update";
    return {
        current: record ? toSide(record.name, { ...record }) : null,
        proposed: toSide(fallback, update.proposed ?? {}),
    };
}
