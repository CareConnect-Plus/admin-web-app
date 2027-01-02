"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import {
    ATTEMPTS,
    fromRows,
    PASS_MARK,
    toRows,
    type MaterialRow,
    type QuestionRow,
} from "@/features/training/lib/courses";
import type { CourseDetail, CourseInput } from "@/features/training/types";
import type { SaveResult } from "@/lib/saving";

export const COURSE_NAME_MAX = 100; // ASSUMED: the contract has no limit
export const COURSE_DESCRIPTION_MAX = 500; // ASSUMED: the contract has no limit

/** The choice for a course that never expires. The API holds it as nothing. */
export const NO_EXPIRY = "NEVER";

export type CourseFormValues = {
    name: string;
    description: string;
    /** Months as text, `NO_EXPIRY`, or null while nothing is chosen. */
    validity: string | null;
    staffTypes: string[];
    materials: MaterialRow[];
    passMark: string;
    attempts: string;
    questions: QuestionRow[];
};

/** A whole number in the range. `kept` is a saved value left as it was. */
const whole = (
    { min, max }: { min: number; max: number },
    kept: string | null,
) =>
    Yup.string().test(
        "range",
        `Enter a whole number from ${min} to ${max}`,
        value => {
            const text = value?.trim() ?? "";
            if (!text || text === kept) return true;
            return (
                /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max
            );
        },
    );

/** All a draft needs: a name, and no impossible number. */
const draftShape = (active: CourseDetail | null) => ({
    name: Yup.string().trim().required("Enter the course name"),
    passMark: whole(PASS_MARK, active && String(active.passMark)),
    attempts: whole(ATTEMPTS, active && String(active.maxAttempts)),
});

/** What a publish needs, and every save of an active course. */
const fullSchema = (active: CourseDetail | null) => {
    const draft = draftShape(active);
    return Yup.object({
        ...draft,
        description: Yup.string().trim().required("Enter a course description"),
        validity: Yup.string()
            .nullable()
            .required("Choose how long the certificate lasts"),
        staffTypes: Yup.array().min(1, "Choose at least one staff type"),
        materials: Yup.array().min(1, "Add at least one video or reading"),
        questions: Yup.array().min(1, "Add at least one question"),
        passMark: draft.passMark.required("Enter the pass mark"),
        attempts: draft.attempts.required("Enter the attempts allowed"),
    });
};

function toInput(values: CourseFormValues, publish: boolean): CourseInput {
    const description = values.description.trim();
    const { validity } = values;
    return {
        name: values.name.trim(),
        ...(description ? { description } : {}),
        ...(validity && validity !== NO_EXPIRY
            ? { validityMonths: Number(validity) }
            : {}),
        staffTypeIds: values.staffTypes,
        materials: fromRows(values.materials),
        questions: fromRows(values.questions),
        // Left empty on a draft, the API uses its own 80 and 3.
        ...(values.passMark.trim()
            ? { passMark: Number(values.passMark) }
            : {}),
        ...(values.attempts.trim()
            ? { maxAttempts: Number(values.attempts) }
            : {}),
        publish,
    };
}

/**
 * Create Training Course, or Edit when `course` is given (spec 0030 AC-3 to
 * AC-6). Submitting publishes, or saves an active course. `saveDraft` checks
 * only what a draft needs.
 */
export function useCourseFormController({
    course,
    onSave,
}: {
    course: CourseDetail | null;
    onSave: (input: CourseInput) => Promise<SaveResult>;
}) {
    /** Why the server refused, shown above the buttons until the next try. */
    const [refused, setRefused] = React.useState<string | null>(null);
    const active = course?.status === "ACTIVE" ? course : null;

    const save = async (values: CourseFormValues, publish: boolean) => {
        setRefused(null);
        const result = await onSave(toInput(values, publish));
        if (typeof result === "object") setRefused(result.refused);
    };

    const formik = useFormik<CourseFormValues>({
        initialValues: {
            name: course?.name ?? "",
            description: course?.description ?? "",
            // The API holds "never" and "not chosen" the same way.
            validity: course
                ? (course.validityMonths?.toString() ?? NO_EXPIRY)
                : null,
            staffTypes: course?.staffTypes.map(({ id }) => id) ?? [],
            materials: toRows(course?.materials ?? []),
            passMark: String(course?.passMark ?? 80),
            attempts: String(course?.maxAttempts ?? 3),
            questions: toRows(course?.questions ?? []),
        },
        validationSchema: fullSchema(active),
        onSubmit: values => save(values, true),
    });

    /** Resolves to the first field that stops even a draft, or null. */
    const saveDraft = async () => {
        if (formik.isSubmitting) return null;
        const draft = draftShape(null);
        for (const name of ["name", "passMark", "attempts"] as const)
            if (!(await draft[name].isValid(formik.values[name]))) {
                await formik.setFieldTouched(name, true);
                return name;
            }
        formik.setSubmitting(true);
        await save(formik.values, false);
        formik.setSubmitting(false);
        return null;
    };

    return { formik, saveDraft, refused, isLoading: formik.isSubmitting };
}
