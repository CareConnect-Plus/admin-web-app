"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { reasonRule } from "@/features/finance/rules";
import type { SaveResult } from "@/lib/saving";

/** One required reason. What the server refused shows beside the field. */
export function useReasonController({
    requiredMessage,
    onSave,
}: {
    requiredMessage: string;
    onSave: (reason: string) => Promise<SaveResult>;
}) {
    return useFormik({
        initialValues: { reason: "" },
        validationSchema: Yup.object({ reason: reasonRule(requiredMessage) }),
        onSubmit: async ({ reason }, helpers) => {
            const result = await onSave(reason.trim());
            if (typeof result === "object")
                helpers.setFieldError("reason", result.refused);
        },
    });
}

/**
 * How a payout or a collection ended. Nothing is chosen in advance, and only a
 * failed one needs a reason.
 */
export function useResultController<Done extends string>({
    onSave,
}: {
    onSave: (
        status: Done | "FAILED",
        failureReason?: string,
    ) => Promise<SaveResult>;
}) {
    return useFormik<{ status: Done | "FAILED" | null; reason: string }>({
        initialValues: { status: null, reason: "" },
        validationSchema: Yup.object({
            status: Yup.string().nullable().required("Choose a result"),
            reason: Yup.string().when("status", {
                is: "FAILED",
                then: () => reasonRule("Enter why it failed"),
            }),
        }),
        onSubmit: async ({ status, reason }, helpers) => {
            if (!status) return;
            const result = await (status === "FAILED"
                ? onSave(status, reason.trim())
                : onSave(status));
            if (typeof result === "object")
                helpers.setFieldError(
                    status === "FAILED" ? "reason" : "status",
                    result.refused,
                );
        },
    });
}
