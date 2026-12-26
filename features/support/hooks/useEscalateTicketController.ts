"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    ESCALATION_REASONS,
    type EscalationReason,
} from "@/features/support/stubs/tickets";

export type EscalateTicketValues = { reason: string | null; summary: string };

export type EscalateTicketInput = {
    reason: EscalationReason;
    summary: string;
};

/** ASSUMED: the summary limits (spec 0016). */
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
 * Escalate to L3: a reason and a summary for the platform team. `onSave`
 * runs the (stubbed) request; reject to keep the dialog open.
 */
export function useEscalateTicketController({
    onSave,
}: {
    onSave: (input: EscalateTicketInput) => Promise<void>;
}) {
    const formik = useFormik<EscalateTicketValues>({
        initialValues: { reason: null, summary: "" },
        validationSchema: schema,
        onSubmit: values => {
            if (!isReason(values.reason)) return;
            return onSave({
                reason: values.reason,
                summary: values.summary.trim(),
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
