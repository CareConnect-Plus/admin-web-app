"use client";

import type * as React from "react";

import { SelectField } from "@/components/form/select-field";
import { TextareaField } from "@/components/form/textarea-field";
import { Avatar } from "@/components/ui/avatar";
import { useEngineerChoices } from "@/features/escalations/hooks/useEngineerChoices";
import type { EscalatedTicket, Engineer } from "@/features/escalations/types";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    ASSIGN_NOTE_MAX,
    useAssignTicketController,
} from "@/features/support/hooks/useAssignTicketController";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";
import type { SaveResult } from "@/lib/saving";

/** ASSUMED: the contract sets no limits, so these match spec 0016. */
const RESOLUTION_MIN = 10;
const RESOLUTION_MAX = 1000;

/** This Figma draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 [&>button_svg]:size-5 [&>textarea]:rounded-sm [&>textarea]:px-2.75 [&>textarea]:py-2.75 [&>textarea]:leading-4.5";

/** And a 24px close icon, clear of the title. */
const DIALOG_CLASS =
    "[&>[data-slot=dialog-close]_svg]:size-6 **:data-[slot=dialog-title]:pr-10";

type TicketDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    ticket: EscalatedTicket;
    /** Takes focus on close when the button that opened this is gone. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
};

type OnAssign = (
    engineer: Engineer,
    note: string | null,
    /** Who held the ticket when the form opened. */
    from: string | null,
) => Promise<SaveResult>;
type OnResolve = (note: string) => Promise<SaveResult>;

/**
 * Assign Ticket (Figma nodes 4604:121844 and 4604:121924), or Reassign Ticket
 * once an engineer holds it (4604:121863).
 */
export function AssignTicketDialog({
    ticket,
    onSave,
    children,
    ...dialog
}: TicketDialogProps & {
    onSave: OnAssign;
    /** The dialog that opens above this one, when someone else changed it. */
    children: React.ReactNode;
}) {
    const reassign = Boolean(ticket.engineerId);
    return (
        <FormDialog
            {...dialog}
            className={DIALOG_CLASS}
            title={reassign ? "Reassign Ticket" : "Assign Ticket"}
            description={`${reassign ? "Reassign" : "Assign"} this support ticket to an agent who will be responsible for handling and resolving the request.`}
        >
            <AssignForm ticket={ticket} onSave={onSave} />
            {children}
        </FormDialog>
    );
}

function AssignForm({
    ticket: { engineerId, engineerName },
    onSave,
}: {
    ticket: EscalatedTicket;
    onSave: OnAssign;
}) {
    const { engineers, isPending, hint } = useEngineerChoices();
    // Whoever holds the ticket is always in the list, so their name shows.
    const options =
        engineerId && engineerName && !engineers.some(e => e.id === engineerId)
            ? [{ id: engineerId, name: engineerName }, ...engineers]
            : engineers;

    const { formik } = useAssignTicketController({
        currentAgentId: engineerId ?? null,
        onSave: async ({ agentId, note }) => {
            const engineer = options.find(e => e.id === agentId);
            if (!engineer) return "kept";
            return onSave(engineer, note, formik.initialValues.agentId);
        },
    });
    const chosen = formik.values.agentId;

    return (
        <DialogForm
            formik={formik}
            submitLabel="Assign Ticket"
            blocked={
                isPending
                    ? "Loading the agents"
                    : !chosen
                      ? "Choose an agent first"
                      : chosen === engineerId
                        ? "Choose a different agent first"
                        : null
            }
        >
            <SelectField
                label="Assign to"
                placeholder="Select a support agent"
                hint={hint}
                options={options.map(({ id, name }) => ({
                    value: id,
                    label: name,
                    icon: (
                        <Avatar
                            name={name}
                            size="xs"
                            decorative
                            className="text-[0.625rem]"
                        />
                    ),
                }))}
                className={`${FIELD_CLASS} [&>button:not(:has([data-placeholder]))]:text-base`}
                field={formik.getFieldProps("agentId")}
                meta={formik.getFieldMeta("agentId")}
                helpers={formik.getFieldHelpers("agentId")}
            />
            <TextareaField
                label="Assignment note"
                placeholder="Add a note for the assigned agent..."
                maxLength={ASSIGN_NOTE_MAX}
                className={`${FIELD_CLASS} [&>textarea]:h-19.25 [&>textarea]:min-h-19.25`}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </DialogForm>
    );
}

/** Resolve Ticket (Figma nodes 4604:121882 and 4604:121903): needs a note. */
export function ResolveTicketDialog({
    ticket,
    onSave,
    ...dialog
}: TicketDialogProps & { onSave: OnResolve }) {
    return (
        <FormDialog
            {...dialog}
            className={DIALOG_CLASS}
            title="Resolve Ticket"
            description="Confirm that the reported issue has been addressed before resolving this ticket."
        >
            <ResolveForm ticket={ticket} onSave={onSave} />
        </FormDialog>
    );
}

function ResolveForm({
    ticket,
    onSave,
}: {
    ticket: EscalatedTicket;
    onSave: OnResolve;
}) {
    const { formik } = useTicketNoteController({
        min: RESOLUTION_MIN,
        max: RESOLUTION_MAX,
        requiredMessage: "Enter a resolution note",
        onSave,
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Resolve Ticket"
            blocked={
                formik.values.note.trim()
                    ? null
                    : "Enter a resolution note first"
            }
        >
            <p className="bg-muted border-border text-foreground rounded-md border px-3.75 py-2.75 text-base leading-5.75 font-semibold">
                {[ticket.reference, ticket.subject].filter(Boolean).join(" · ")}
            </p>
            <TextareaField
                label="Resolution note"
                placeholder="Describe the issue resolution and actions taken..."
                hint="This also resolves the organisation's ticket, and the note goes to the person who raised it."
                maxLength={RESOLUTION_MAX}
                className={`${FIELD_CLASS} [&>textarea]:h-33 [&>textarea]:min-h-33`}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </DialogForm>
    );
}
