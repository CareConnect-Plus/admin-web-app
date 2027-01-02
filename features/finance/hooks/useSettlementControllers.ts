"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { reasonRule } from "@/features/finance/rules";
import type { RecalculateInput, ResolveInput } from "@/features/finance/types";
import type { SaveResult } from "@/lib/saving";

/**
 * Resolving a dispute (AC-10): release or reject, with nothing chosen in
 * advance. `onReject` asks once more before anything is sent.
 */
export function useResolveDisputeController({
    onRelease,
    onReject,
}: {
    onRelease: (input: ResolveInput) => Promise<SaveResult>;
    onReject: () => void;
}) {
    return useFormik<{
        decision: ResolveInput["decision"] | null;
        note: string;
    }>({
        initialValues: { decision: null, note: "" },
        validationSchema: Yup.object({
            decision: Yup.string()
                .nullable()
                .required("Choose Release payment or Reject payment"),
            note: reasonRule("Enter a note"),
        }),
        onSubmit: async ({ decision, note }, helpers) => {
            if (decision === "REJECT") return onReject();
            if (!decision) return;
            const result = await onRelease({ decision, note: note.trim() });
            if (typeof result === "object")
                helpers.setFieldError("note", result.refused);
        },
    });
}

/** Recalculating a visit that had no pay band (AC-11). */
export function useRecalculateController({
    onSave,
}: {
    onSave: (input: RecalculateInput) => Promise<SaveResult>;
}) {
    return useFormik<{ payBandId: string | null; note: string }>({
        initialValues: { payBandId: null, note: "" },
        validationSchema: Yup.object({
            payBandId: Yup.string().nullable().required("Select a pay band"),
            note: reasonRule("Enter a note"),
        }),
        onSubmit: async ({ payBandId, note }, helpers) => {
            if (!payBandId) return;
            const result = await onSave({ payBandId, note: note.trim() });
            if (typeof result === "object")
                helpers.setFieldError(
                    /band/i.test(result.refused) ? "payBandId" : "note",
                    result.refused,
                );
        },
    });
}
