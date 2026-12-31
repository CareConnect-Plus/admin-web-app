"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    DAYS_NEEDED,
    minutesOf,
    plural,
    SUGGESTED_TASKS,
    VISIT_DURATION,
} from "@/features/patients/patientLabels";
import { stubId } from "@/features/patients/stubs/patients";
import {
    ELIGIBLE_CARERS,
    findPerson,
    SUPERVISORS,
} from "@/features/patients/stubs/people";
import type {
    CareNeed,
    CarePlan,
    CarePlanInput,
    CareTask,
    DoseFrequency,
    MobilitySupport,
    Person,
    PlanMedication,
    Route,
    VisitDuration,
    VisitFrequency,
    Weekday,
} from "@/features/patients/types";

export const TEXT_MAX = 100; // ASSUMED: no contract yet
export const NOTES_MAX = 2000; // ASSUMED:

export type CarePlanValues = {
    summary: string;
    personalCare: CareNeed[];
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
    carers: string[];
    supervisor: string | null;
    /** The entry being typed; `medications` holds the ones already added. */
    /** The added medication being changed, or "" for a new one. */
    doseId: string;
    doseName: string | null;
    doseDosage: string;
    doseRoute: Route | null;
    doseFrequency: DoseFrequency | null;
    doseTime: string;
    doseInstructions: string;
    medications: PlanMedication[];
};

const EMPTY_DOSE = {
    doseId: "",
    doseName: null,
    doseDosage: "",
    doseRoute: null,
    doseFrequency: null,
    doseTime: "",
    doseInstructions: "",
};
const DOSE_KEYS = Object.keys(EMPTY_DOSE) as (keyof typeof EMPTY_DOSE)[];

const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
const timeOk = (value: string) => TIME.test(value.trim());
/** "9:05" as "09:05". */
const padTime = (value: string) => value.trim().padStart(5, "0");
const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const TIME_HELP = "Enter a 24 hour time like 09:30";

/** An entry with nothing typed is skipped; one with anything must be complete. */
const doseStarted = (values: CarePlanValues) =>
    DOSE_KEYS.some(key => Boolean(values[key]?.trim()));

const doseField = (message: string) =>
    Yup.string()
        .nullable()
        .test("dose", message, function (value) {
            return (
                !doseStarted(this.parent as CarePlanValues) ||
                Boolean(value?.trim())
            );
        });

const schema = Yup.object({
    summary: Yup.string().trim().required("Enter the care needs summary"),
    personalCare: Yup.array().min(1, "Choose at least one requirement"),
    mobility: Yup.string().nullable().required("Choose the mobility support"),
    frequency: Yup.string().nullable().required("Choose the visit frequency"),
    days: Yup.array().test("count", "", function (value) {
        const { frequency } = this.parent as CarePlanValues;
        if (!frequency) return true;
        const needed = DAYS_NEEDED[frequency];
        const picked = value?.length ?? 0;
        if (needed === 0 || (needed === null ? picked > 0 : picked === needed))
            return true;
        return this.createError({
            message:
                needed === null
                    ? "Choose at least one day"
                    : `Choose ${plural(needed, "day")}`,
        });
    }),
    duration: Yup.string().nullable().required("Choose the visit duration"),
    startTime: Yup.string()
        .trim()
        .required("Enter the start time")
        .test("time", TIME_HELP, value => !value || timeOk(value)),
    endTime: Yup.string()
        .trim()
        .required("Enter the end time")
        .test("time", TIME_HELP, value => !value || timeOk(value))
        .test("order", "", function (value) {
            const { startTime, duration } = this.parent as CarePlanValues;
            if (!value || !timeOk(value) || !timeOk(startTime)) return true;
            const start = minutesOf(startTime.trim());
            const length = minutesOf(value.trim()) - start;
            if (length <= 0)
                return this.createError({
                    message: "End time must be after the start time",
                });
            if (!duration || duration === "CUSTOM") return true;
            if (length === Number(duration)) return true;
            const end = start + Number(duration);
            return this.createError({
                message:
                    end < 24 * 60
                        ? `A visit of ${VISIT_DURATION[duration]} from ${clock(start)} ends at ${clock(end)}`
                        : "This visit would run past midnight. Choose an earlier start",
            });
        }),
    carers: Yup.array().min(1, "Choose at least one carer"),
    supervisor: Yup.string().nullable().required("Choose a supervisor"),
    doseName: doseField("Choose the medication"),
    doseDosage: doseField("Enter the dosage"),
    doseRoute: doseField("Choose the route"),
    doseFrequency: doseField("Choose the frequency"),
    doseTime: doseField("Enter the scheduled time").test(
        "time",
        TIME_HELP,
        value => !value || timeOk(value),
    ),
});

const toDose = (values: CarePlanValues): PlanMedication | null =>
    values.doseName && values.doseRoute && values.doseFrequency
        ? {
              id: values.doseId || stubId("dose"),
              name: values.doseName,
              dosage: values.doseDosage.trim(),
              route: values.doseRoute,
              frequency: values.doseFrequency,
              time: padTime(values.doseTime),
              instructions: values.doseInstructions.trim(),
          }
        : null;

/** The list with this medication added, or changed when it is there already. */
const withDose = (doses: PlanMedication[], dose: PlanMedication) =>
    doses.some(item => item.id === dose.id)
        ? doses.map(item => (item.id === dose.id ? dose : item))
        : [...doses, dose];

/**
 * Create or edit a care plan. A medication that is typed but not yet added is
 * saved with the rest. `onSave` runs the (stubbed) request.
 */
export function useCarePlanFormController({
    plan,
    supervisor,
    onSave,
}: {
    plan: CarePlan | null;
    /** The patient's own supervisor, chosen to start with. */
    supervisor: Person;
    onSave: (input: CarePlanInput) => Promise<void>;
}) {
    const formik = useFormik<CarePlanValues>({
        initialValues: {
            summary: plan?.summary ?? "",
            personalCare: plan?.personalCare ?? [],
            personalCareNotes: plan?.personalCareNotes ?? "",
            tasks: plan?.tasks ?? [],
            mobility: plan?.mobility ?? null,
            mobilityNotes: plan?.mobilityNotes ?? "",
            dietary: plan?.dietary ?? "",
            frequency: plan?.frequency ?? null,
            days: plan?.days ?? [],
            duration: plan?.duration ?? null,
            startTime: plan?.startTime ?? "",
            endTime: plan?.endTime ?? "",
            carers: plan?.carers.map(carer => carer.name) ?? [],
            supervisor: (plan?.supervisor ?? supervisor).name,
            ...EMPTY_DOSE,
            medications: plan?.medications ?? [],
        },
        validationSchema: schema,
        onSubmit: async values => {
            const lead = findPerson(SUPERVISORS, values.supervisor);
            if (
                !lead ||
                !values.mobility ||
                !values.frequency ||
                !values.duration
            )
                return;
            const dose = doseStarted(values) ? toDose(values) : null;
            await onSave({
                summary: values.summary.trim(),
                personalCare: values.personalCare,
                personalCareNotes: values.personalCareNotes.trim(),
                tasks: values.tasks,
                mobility: values.mobility,
                mobilityNotes: values.mobilityNotes.trim(),
                dietary: values.dietary.trim(),
                frequency: values.frequency,
                days: values.frequency === "DAILY" ? [] : values.days,
                duration: values.duration,
                startTime: padTime(values.startTime),
                endTime: padTime(values.endTime),
                carers: values.carers.flatMap(
                    name => findPerson(ELIGIBLE_CARERS, name) ?? [],
                ),
                supervisor: lead,
                medications: dose
                    ? withDose(values.medications, dose)
                    : values.medications,
            });
        },
    });

    const { values } = formik;
    const started = doseStarted(values);

    /** The first need suggests the tasks; clearing every need clears them. */
    const chooseNeeds = (personalCare: CareNeed[]) =>
        formik.setValues({
            ...values,
            personalCare,
            tasks:
                personalCare.length === 0
                    ? []
                    : values.personalCare.length === 0
                      ? SUGGESTED_TASKS
                      : values.tasks,
        });

    const clearDose = () => fillDose(EMPTY_DOSE);
    const fillDose = async (dose: Partial<CarePlanValues>) => {
        const cleared = { ...formik.touched };
        DOSE_KEYS.forEach(key => delete cleared[key]);
        await formik.setValues({ ...values, ...dose });
        await formik.setTouched(cleared, false);
    };
    /** Puts an added medication back in the fields to change it. */
    const editMedication = (dose: PlanMedication) =>
        fillDose({
            doseId: dose.id,
            doseName: dose.name,
            doseDosage: dose.dosage,
            doseRoute: dose.route,
            doseFrequency: dose.frequency,
            doseTime: dose.time,
            doseInstructions: dose.instructions,
        });

    /** Moves the typed medication into the list, or shows what it still needs. */
    const addMedication = async () => {
        const errors = await formik.validateForm();
        if (DOSE_KEYS.some(key => errors[key])) {
            await formik.setTouched({
                ...formik.touched,
                ...Object.fromEntries(DOSE_KEYS.map(key => [key, true])),
            });
            return;
        }
        const dose = toDose(values);
        if (!dose) return;
        await fillDose({
            ...EMPTY_DOSE,
            medications: withDose(values.medications, dose),
        });
    };

    const removeMedication = (id: string) =>
        void fillDose({
            ...(values.doseId === id ? EMPTY_DOSE : {}),
            medications: values.medications.filter(dose => dose.id !== id),
        });

    const filled =
        [
            values.summary,
            values.mobility,
            values.frequency,
            values.duration,
            values.startTime,
            values.endTime,
            values.supervisor,
        ].every(value => value?.trim()) &&
        values.personalCare.length > 0 &&
        values.carers.length > 0;

    return {
        formik,
        filled,
        started,
        chooseNeeds,
        addMedication,
        editMedication,
        clearMedication: clearDose,
        removeMedication,
    };
}
