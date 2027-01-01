"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    daysProblem,
    parseTimes,
    takesDays,
    takesTimes,
    TIME_HELP,
    timeOk,
    timesProblem,
} from "@/features/patients/doses";
import { localId } from "@/features/patients/localId";
import {
    DAYS_NEEDED,
    minutesOf,
    plural,
    SUGGESTED_TASKS,
    VISIT_DURATION,
} from "@/features/patients/patientLabels";
import {
    toPlanInput,
    toPlanValues,
    type PlanValues,
} from "@/features/patients/planValues";
import type { CarePlanInput, PlanDose } from "@/features/patients/types";

export const TEXT_MAX = 100; // ASSUMED: no contract yet
export const NOTES_MAX = 2000; // ASSUMED:

/** The plan, then the medication entry being typed. */
export type CarePlanValues = PlanValues & {
    /** The added medication being changed, or "" for a new one. */
    doseId: string;
    doseName: string;
    doseDosage: string;
    doseRoute: string | null;
    doseFrequency: string | null;
    /** "08:00, 20:00" */
    doseTimes: string;
    doseDays: string[];
    doseInstructions: string;
};

const EMPTY_DOSE = {
    doseId: "",
    doseName: "",
    doseDosage: "",
    doseRoute: null,
    doseFrequency: null,
    doseTimes: "",
    doseDays: [] as string[],
    doseInstructions: "",
};
const DOSE_KEYS = Object.keys(EMPTY_DOSE) as (keyof typeof EMPTY_DOSE)[];

const clock = (minutes: number) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** An entry with nothing typed is skipped; one with anything must be complete. */
const doseStarted = (values: CarePlanValues) =>
    DOSE_KEYS.some(key => {
        const value = values[key];
        return Array.isArray(value) ? value.length > 0 : value?.trim();
    });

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
    carerIds: Yup.array().min(1, "Choose at least one carer"),
    supervisorId: Yup.string().nullable().required("Choose a supervisor"),
    doseName: doseField("Enter the medication name"),
    doseDosage: doseField("Enter the dosage"),
    doseRoute: doseField("Choose the route"),
    doseFrequency: doseField("Choose the frequency"),
    doseTimes: Yup.string().test("times", function (value) {
        const values = this.parent as CarePlanValues;
        const message = timesProblem(values.doseFrequency, value ?? "");
        return !message || this.createError({ message });
    }),
    doseDays: Yup.array().test("days", function (value) {
        const values = this.parent as CarePlanValues;
        const message = daysProblem(values.doseFrequency, value ?? []);
        return !message || this.createError({ message });
    }),
});

const toDose = (values: CarePlanValues): PlanDose | null =>
    values.doseName.trim() && values.doseRoute && values.doseFrequency
        ? {
              id: values.doseId || localId("dose"),
              name: values.doseName.trim(),
              dosage: values.doseDosage.trim(),
              route: values.doseRoute,
              frequency: values.doseFrequency,
              times: takesTimes(values.doseFrequency)
                  ? parseTimes(values.doseTimes)
                  : [],
              days: takesDays(values.doseFrequency) ? values.doseDays : [],
              instructions: values.doseInstructions.trim(),
          }
        : null;

/** The list with this medication added, or changed when it is there already. */
const withDose = (doses: PlanDose[], dose: PlanDose) =>
    doses.some(item => item.id === dose.id)
        ? doses.map(item => (item.id === dose.id ? dose : item))
        : [...doses, dose];

/**
 * Create or edit a care plan. A medication that is typed but not yet added is
 * saved with the rest. `onSave` runs the request.
 */
export function useCarePlanFormController({
    plan,
    supervisorId,
    onSave,
}: {
    plan: CarePlanInput | null;
    /** The patient's own supervisor, chosen to start with. */
    supervisorId: string | null;
    onSave: (input: CarePlanInput) => Promise<void>;
}) {
    const formik = useFormik<CarePlanValues>({
        initialValues: { ...toPlanValues(plan, supervisorId), ...EMPTY_DOSE },
        validationSchema: schema,
        onSubmit: async values => {
            const dose = doseStarted(values) ? toDose(values) : null;
            const input = toPlanInput(
                dose
                    ? {
                          ...values,
                          medications: withDose(values.medications, dose),
                      }
                    : values,
            );
            if (input) await onSave(input);
        },
    });

    const { values } = formik;
    const started = doseStarted(values);

    /** The first need suggests the tasks; clearing every need clears them. */
    const chooseNeeds = (personalCare: string[]) =>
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
    const editMedication = (dose: PlanDose) =>
        fillDose({
            doseId: dose.id,
            doseName: dose.name,
            doseDosage: dose.dosage,
            doseRoute: dose.route,
            doseFrequency: dose.frequency,
            doseTimes: dose.times.join(", "),
            doseDays: dose.days,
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
            values.supervisorId,
        ].every(value => value?.trim()) &&
        values.personalCare.length > 0 &&
        values.carerIds.length > 0;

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
