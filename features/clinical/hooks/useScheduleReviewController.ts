"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    OVERDUE_DAYS,
    REVIEW_CYCLES,
    type ReviewCycle,
} from "@/features/clinical/stubs/reviews";

export type ScheduleReviewValues = {
    patientId: string | null;
    cycle: string | null;
    overdueDays: string;
    notes: string;
};

export type ScheduleReviewInput = {
    patientId: string;
    cycle: ReviewCycle;
    overdueDays: number;
    notes: string | null;
};

export const REVIEW_NOTES_MAX = 500;

export const isReviewCycle = (value: unknown): value is ReviewCycle =>
    typeof value === "string" && value in REVIEW_CYCLES;

export const overdueDaysSchema = Yup.string()
    .trim()
    .required("Enter the overdue alert threshold")
    .test(
        "days",
        `Enter a whole number of days from ${OVERDUE_DAYS.min} to ${OVERDUE_DAYS.max}`,
        value => {
            if (!value) return true;
            if (!/^\d+$/.test(value)) return false;
            const days = Number(value);
            return days >= OVERDUE_DAYS.min && days <= OVERDUE_DAYS.max;
        },
    );

const schema = Yup.object({
    patientId: Yup.string().nullable().required("Choose a patient"),
    cycle: Yup.string().nullable().required("Choose a review cycle"),
    overdueDays: overdueDaysSchema,
    notes: Yup.string().max(
        REVIEW_NOTES_MAX,
        `Use ${REVIEW_NOTES_MAX} characters or fewer`,
    ),
});

/**
 * Schedule Review: patient, cycle, overdue alert threshold and an optional
 * note. `onSave` runs the (stubbed) request; reject to keep the dialog open.
 */
export function useScheduleReviewController({
    onSave,
}: {
    onSave: (input: ScheduleReviewInput) => Promise<void>;
}) {
    const formik = useFormik<ScheduleReviewValues>({
        initialValues: {
            patientId: null,
            cycle: null,
            overdueDays: "",
            notes: "",
        },
        validationSchema: schema,
        onSubmit: values => {
            if (!values.patientId || !isReviewCycle(values.cycle)) return;
            return onSave({
                patientId: values.patientId,
                cycle: values.cycle,
                overdueDays: Number(values.overdueDays.trim()),
                notes: values.notes.trim() || null,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
