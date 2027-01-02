"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { nextDueFrom } from "@/features/clinical/lib/reviewDates";
import type { SaveResult } from "@/features/clinical/lib/saving";
import {
    OVERDUE_DAYS,
    SCHEDULE_NOTES_MAX,
    isWholeWithin,
} from "@/features/clinical/rules";
import type {
    Review,
    ReviewCycle,
    ReviewInput,
} from "@/features/clinical/types";
import { toIsoDate } from "@/lib/format";

/** The calendar day in Lagos, whatever time zone the browser is in. */
export const todayInLagos = () => toIsoDate(new Date());

/*
 * `old` is the saved value when a review is being changed. It may stay as it
 * is, even when a new value would not be allowed (AC-20).
 */
const dueOnRule = (old: string | null = null) =>
    Yup.string()
        .nullable()
        .test(
            "today or later",
            "Choose today or a later date",
            value => !value || value === old || value >= todayInLagos(),
        );
const overdueDaysRule = (old: string | null = null) =>
    Yup.string()
        .trim()
        .required("Enter the overdue alert threshold")
        .test(
            "days",
            `Enter a whole number of days from ${OVERDUE_DAYS.min} to ${OVERDUE_DAYS.max}`,
            value =>
                !value || value === old || isWholeWithin(value, OVERDUE_DAYS),
        );
const notesRule = Yup.string().max(
    SCHEDULE_NOTES_MAX,
    `Use ${SCHEDULE_NOTES_MAX} characters or fewer`,
);

/** The field a server message is about. Its words are all we have to go on. */
const fieldOf = (message: string) =>
    /overdue|days/i.test(message)
        ? "overdueDays"
        : /note/i.test(message)
          ? "notes"
          : "dueOn";

type ScheduleValues = {
    patientId: string | null;
    cycle: ReviewCycle | null;
    /** Null until the admin picks a date: then it follows the cycle. */
    dueOn: string | null;
    overdueDays: string;
    notes: string;
};

/** Schedule Review: one patient's first review in a new cycle (AC-18). */
export function useScheduleReviewController({
    onSave,
}: {
    onSave: (input: ReviewInput) => Promise<SaveResult>;
}) {
    const dueOnOf = ({ dueOn, cycle }: ScheduleValues) =>
        dueOn ?? (cycle && nextDueFrom(todayInLagos(), cycle));
    const formik = useFormik<ScheduleValues>({
        initialValues: {
            patientId: null,
            cycle: null,
            dueOn: null,
            overdueDays: "",
            notes: "",
        },
        validationSchema: Yup.object({
            patientId: Yup.string().nullable().required("Choose a patient"),
            cycle: Yup.string().nullable().required("Choose a review cycle"),
            dueOn: dueOnRule(),
            overdueDays: overdueDaysRule(),
            notes: notesRule,
        }),
        onSubmit: async (values, helpers) => {
            const dueOn = dueOnOf(values);
            if (!values.patientId || !values.cycle || !dueOn) return;
            const result = await onSave({
                patientId: values.patientId,
                cycle: values.cycle,
                dueOn,
                overdueAfterDays: Number(values.overdueDays),
                ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
            });
            if (typeof result === "object")
                helpers.setFieldError(fieldOf(result.refused), result.refused);
        },
    });
    return { formik, dueOn: dueOnOf(formik.values) };
}

export type ReviewSettings = {
    dueOn: string;
    overdueAfterDays: number;
    notes: string;
};

/** Schedule settings: the due date, overdue days and notes (AC-20). */
export function useReviewSettingsController({
    opened,
    onSave,
}: {
    /** The review as it was when the form opened. */
    opened: Review;
    onSave: (settings: ReviewSettings) => Promise<SaveResult>;
}) {
    const initialValues = {
        dueOn: opened.dueOn,
        overdueDays: String(opened.overdueAfterDays),
        notes: opened.notes ?? "",
    };
    const formik = useFormik<{
        dueOn: string | null;
        overdueDays: string;
        notes: string;
    }>({
        initialValues,
        enableReinitialize: true,
        validationSchema: Yup.object({
            dueOn: dueOnRule(opened.dueOn).required("Choose a due date"),
            overdueDays: overdueDaysRule(initialValues.overdueDays),
            notes: notesRule,
        }),
        onSubmit: async (values, helpers) => {
            if (!values.dueOn) return;
            const result = await onSave({
                dueOn: values.dueOn,
                overdueAfterDays: Number(values.overdueDays),
                notes: values.notes.trim(),
            });
            if (typeof result === "object")
                helpers.setFieldError(fieldOf(result.refused), result.refused);
        },
    });
    const changed =
        formik.values.dueOn !== initialValues.dueOn ||
        formik.values.overdueDays.trim() !== initialValues.overdueDays ||
        formik.values.notes.trim() !== initialValues.notes.trim();
    return { formik, changed };
}
