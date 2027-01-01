import { padTime, takesDays, takesTimes } from "@/features/patients/doses";
import {
    readCareTasks,
    withCareTasks,
} from "@/features/patients/labelledLines";
import { localId } from "@/features/patients/localId";
import {
    CARE_NEEDS,
    keyOf,
    minutesOf,
    ROUTES,
    VISIT_DURATION,
    WEEKDAYS,
    WIRE_FREQUENCY,
    wordOf,
} from "@/features/patients/patientLabels";
import type {
    CarePlanInput,
    CareTask,
    MobilitySupport,
    PlanDose,
    VisitDuration,
    VisitFrequency,
    Weekday,
} from "@/features/patients/types";

/** What the care plan form holds, apart from the medication being typed. */
export type PlanValues = {
    summary: string;
    /** Words, as on the wire: "Bathing". */
    personalCare: string[];
    personalCareNotes: string;
    tasks: CareTask[];
    mobility: MobilitySupport | null;
    mobilityNotes: string;
    dietary: string;
    frequency: VisitFrequency | null;
    days: Weekday[];
    duration: VisitDuration | null;
    startTime: string;
    endTime: string;
    carerIds: string[];
    supervisorId: string | null;
    medications: PlanDose[];
};

const readDuration = (minutes: number | undefined): VisitDuration | null => {
    if (!minutes) return null;
    return keyOf(VISIT_DURATION, String(minutes)) ?? "CUSTOM";
};

/** A saved plan as form values, or an empty form. */
export function toPlanValues(
    plan: CarePlanInput | null,
    supervisorId: string | null,
): PlanValues {
    const { note, tasks } = readCareTasks(plan?.personalCareNote);
    const routine = plan?.routine;
    return {
        summary: plan?.needsSummary ?? "",
        personalCare: (plan?.personalCare ?? []).map(need =>
            wordOf(CARE_NEEDS, need),
        ),
        personalCareNotes: note,
        tasks,
        mobility: plan?.mobilitySupport ?? null,
        mobilityNotes: plan?.mobilityNotes ?? "",
        dietary: plan?.dietaryRequirements ?? "",
        frequency: keyOf(WIRE_FREQUENCY, routine?.frequency),
        days: (routine?.days ?? []).flatMap(day => keyOf(WEEKDAYS, day) ?? []),
        duration: readDuration(routine?.durationMinutes),
        startTime: routine?.startTime?.slice(0, 5) ?? "",
        endTime: routine?.endTime?.slice(0, 5) ?? "",
        carerIds: routine?.carerIds ?? [],
        supervisorId: routine?.supervisorId ?? supervisorId,
        medications: (plan?.medications ?? []).map(dose => ({
            id: localId("dose"),
            name: dose.name ?? "",
            dosage: dose.dosage ?? "",
            // ASSUMED: free text on the wire, so the portal keeps its words.
            route: wordOf(ROUTES, dose.route),
            frequency: dose.frequency ?? "",
            times: dose.times ?? [],
            days: dose.daysOfWeek ?? [],
            instructions: dose.instructions ?? "",
        })),
    };
}

/** The wire body. Null while an answer the API needs is missing. */
export function toPlanInput(values: PlanValues): CarePlanInput | null {
    const { mobility, frequency, duration, supervisorId } = values;
    if (!mobility || !frequency || !duration || !supervisorId) return null;
    const startTime = padTime(values.startTime);
    const endTime = padTime(values.endTime);
    return {
        needsSummary: values.summary.trim(),
        personalCare: values.personalCare,
        personalCareNote: withCareTasks(values.personalCareNotes, values.tasks),
        mobilitySupport: mobility,
        mobilityNotes: values.mobilityNotes.trim(),
        dietaryRequirements: values.dietary.trim(),
        routine: {
            frequency: WIRE_FREQUENCY[frequency],
            days: frequency === "DAILY" ? [] : values.days,
            durationMinutes:
                duration === "CUSTOM"
                    ? minutesOf(endTime) - minutesOf(startTime)
                    : Number(duration),
            startTime,
            endTime,
            carerIds: values.carerIds,
            supervisorId,
        },
        medications: values.medications.map(dose => ({
            name: dose.name,
            dosage: dose.dosage,
            route: dose.route,
            frequency: dose.frequency,
            times: takesTimes(dose.frequency) ? dose.times : [],
            daysOfWeek: takesDays(dose.frequency) ? dose.days : [],
            instructions: dose.instructions,
        })),
    };
}
