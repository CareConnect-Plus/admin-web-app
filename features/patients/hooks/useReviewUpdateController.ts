"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type ReviewDecision = "KEEP" | "USE_PATIENT";
export type ReviewValues = { decision: ReviewDecision | null; note: string };

const schema = Yup.object({
    decision: Yup.string().nullable().required("Choose a decision"),
    note: Yup.string().trim().required("Enter a review note"),
});

/** Review Patient Update: which severity to keep, and why. */
export function useReviewUpdateController({
    onSave,
}: {
    onSave: (decision: ReviewDecision, note: string) => Promise<void>;
}) {
    const formik = useFormik<ReviewValues>({
        initialValues: { decision: null, note: "" },
        validationSchema: schema,
        onSubmit: async ({ decision, note }) => {
            if (decision) await onSave(decision, note.trim());
        },
    });
    const { decision, note } = formik.values;
    return { formik, filled: decision !== null && note.trim() !== "" };
}
