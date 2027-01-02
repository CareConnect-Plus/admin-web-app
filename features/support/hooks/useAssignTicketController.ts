"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SaveResult } from "@/lib/saving";

export type AssignTicketValues = { agentId: string | null; note: string };

export type AssignTicketInput = { agentId: string; note: string | null };

/** ASSUMED: the contract sets no limit (spec 0016). */
export const ASSIGN_NOTE_MAX = 500;

const schema = Yup.object({
    agentId: Yup.string().nullable().required("Choose a support agent"),
    note: Yup.string().max(
        ASSIGN_NOTE_MAX,
        `Use ${ASSIGN_NOTE_MAX} characters or fewer`,
    ),
});

/**
 * Assign or Reassign Ticket: an agent and an optional note. What the server
 * refused shows beside the agent.
 */
export function useAssignTicketController({
    currentAgentId,
    onSave,
}: {
    /** Reassign opens with the current agent chosen. */
    currentAgentId: string | null;
    onSave: (input: AssignTicketInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<AssignTicketValues>({
        initialValues: { agentId: currentAgentId, note: "" },
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            if (!values.agentId) return;
            const result = await onSave({
                agentId: values.agentId,
                note: values.note.trim() || null,
            });
            if (typeof result === "object")
                helpers.setFieldError("agentId", result.refused);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
