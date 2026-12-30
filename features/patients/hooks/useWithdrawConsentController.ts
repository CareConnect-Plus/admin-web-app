"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

/** Record Consent Withdrawal: the reason. */
export function useWithdrawConsentController({
    onSave,
}: {
    onSave: (reason: string) => Promise<void>;
}) {
    const formik = useFormik({
        initialValues: { reason: "" },
        validationSchema: Yup.object({
            reason: Yup.string()
                .trim()
                .required("Enter the reason for consent withdrawal"),
        }),
        onSubmit: values => onSave(values.reason.trim()),
    });
    return { formik, filled: formik.values.reason.trim() !== "" };
}
