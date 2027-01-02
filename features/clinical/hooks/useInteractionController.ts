"use client";

import { useFormik, type FormikHelpers } from "formik";
import * as Yup from "yup";

import { noteSchema } from "@/features/clinical/hooks/useClinicalNoteController";
import type { SaveResult } from "@/features/clinical/lib/saving";
import { DECISION_NOTE_MIN } from "@/features/clinical/rules";
import type {
    InteractionDecision,
    InteractionInput,
} from "@/features/clinical/types";

type Values = { decision: InteractionDecision | null; note: string };
type Form = Pick<FormikHelpers<Values>, "resetForm" | "setFieldError">;

/**
 * Approve or withhold a dose with a drug interaction (spec 0011 AC-11, AC-12).
 * Neither is chosen at first. Approving waits for `onConfirm`, which the
 * confirm dialog calls; withholding is sent at once.
 */
export function useInteractionController({
    onApprove,
    onSave,
}: {
    /** Opens the dialog that names what is about to be approved. */
    onApprove: () => void;
    onSave: (input: InteractionInput) => Promise<SaveResult>;
}) {
    const send = async ({ decision, note }: Values, form: Form) => {
        if (!decision) return;
        const result = await onSave({ decision, note: note.trim() });
        if (result === "saved") form.resetForm();
        else if (result !== "kept") form.setFieldError("note", result.refused);
    };
    const formik = useFormik<Values>({
        initialValues: { decision: null, note: "" },
        validationSchema: Yup.object({
            decision: Yup.string()
                .nullable()
                .required("Choose to approve or withhold the dose"),
            note: noteSchema(
                DECISION_NOTE_MIN,
                "Enter a review note before deciding",
            ),
        }),
        onSubmit: async (values, helpers) => {
            if (values.decision === "APPROVED") onApprove();
            else await send(values, helpers);
        },
    });

    return {
        formik,
        isLoading: formik.isSubmitting,
        onConfirm: () => send(formik.values, formik),
    };
}
