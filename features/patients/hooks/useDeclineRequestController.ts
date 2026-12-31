"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

/** Decline Care Request: the reason. */
export function useDeclineRequestController({
    onSave,
}: {
    onSave: (reason: string) => Promise<void>;
}) {
    const formik = useFormik({
        initialValues: { reason: "" },
        validationSchema: Yup.object({
            reason: Yup.string()
                .trim()
                .required("Enter the reason for declining"),
        }),
        onSubmit: values => onSave(values.reason.trim()),
    });
    return { formik, filled: formik.values.reason.trim() !== "" };
}
