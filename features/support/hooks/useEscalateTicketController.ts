"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { ESCALATION_REASONS } from "@/features/support/ticketLabels";
import type { EscalateInput, EscalationReason } from "@/features/support/types";
import type { SaveResult } from "@/lib/saving";

export type EscalateTicketValues = { reason: string | null; summary: string };

/** ASSUMED: the contract sets no limits (spec 0016). */
export const SUMMARY_MIN = 10;
export const SUMMARY_MAX = 1000;

const isReason = (value: unknown): value is EscalationReason =>
    typeof value === "string" && value in ESCALATION_REASONS;

const schema = Yup.object({
    reason: Yup.string().nullable().required("Choose a reason for escalation"),
    summary: Yup.string()
        .trim()
        .required("Enter a summary for the platform team")
        .min(SUMMARY_MIN, `Enter at least ${SUMMARY_MIN} characters`)
        .max(SUMMARY_MAX, `Use ${SUMMARY_MAX} characters or fewer`),
});

/**
 * Escalate to L3: a reason and a summary for the platform team. What the server
 * refused shows beside the summary.
 */
export function useEscalateTicketController({
    onSave,
}: {
    onSave: (input: EscalateInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<EscalateTicketValues>({
        initialValues: { reason: null, summary: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            if (!isReason(values.reason)) return;
            const result = await onSave({
                reason: values.reason,
                summary: values.summary.trim(),
            });
            if (typeof result === "object")
                helpers.setFieldError("summary", result.refused);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
