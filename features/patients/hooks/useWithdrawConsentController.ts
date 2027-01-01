"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { WithdrawInput, WithdrawMethod } from "@/features/patients/types";

export type WithdrawValues = {
    requestedBy: string;
    relationship: string | null;
    method: WithdrawMethod | null;
    reason: string;
};

/** Record Consent Withdrawal: who asked, how, and why. */
export function useWithdrawConsentController({
    patientName,
    onSave,
}: {
    /** The patient is who usually asks, so the form starts with them. */
    patientName: string;
    onSave: (input: WithdrawInput) => Promise<void>;
}) {
    const formik = useFormik<WithdrawValues>({
        initialValues: {
            requestedBy: patientName,
            relationship: SELF,
            method: null,
            reason: "",
        },
        validationSchema: Yup.object({
            requestedBy: Yup.string().trim().required("Enter who asked"),
            relationship: Yup.string()
                .nullable()
                .required("Choose the relationship"),
            method: Yup.string().nullable().required("Choose the method"),
            reason: Yup.string()
                .trim()
                .required("Enter the reason for consent withdrawal"),
        }),
        onSubmit: async ({ requestedBy, relationship, method, reason }) => {
            if (!relationship || !method) return;
            await onSave({
                requestedBy: requestedBy.trim(),
                relationship,
                method,
                reason: reason.trim(),
            });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}

/** ASSUMED: the relationship when the patient asked. The API takes any text. */
export const SELF = "Self";
