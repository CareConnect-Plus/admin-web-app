"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type AssignTicketValues = { agentId: string | null; note: string };

export type AssignTicketInput = { agentId: string; note: string | null };

/** ASSUMED: the assignment note limit (spec 0016). */
export const ASSIGN_NOTE_MAX = 500;

const schema = Yup.object({
    agentId: Yup.string().nullable().required("Choose a support agent"),
    note: Yup.string().max(
        ASSIGN_NOTE_MAX,
        `Use ${ASSIGN_NOTE_MAX} characters or fewer`,
    ),
});

/**
 * Assign or Reassign Ticket: an agent and an optional note. `onSave` runs the
 * (stubbed) request; reject to keep the dialog open.
 */
export function useAssignTicketController({
    currentAgentId,
    onSave,
}: {
    /** Reassign opens with the current agent chosen. */
    currentAgentId: string | null;
    onSave: (input: AssignTicketInput) => Promise<void>;
}) {
    const formik = useFormik<AssignTicketValues>({
        initialValues: { agentId: currentAgentId, note: "" },
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values => {
            if (!values.agentId) return;
            return onSave({
                agentId: values.agentId,
                note: values.note.trim() || null,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
