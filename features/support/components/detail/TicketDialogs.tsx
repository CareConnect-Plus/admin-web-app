"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { TextareaField } from "@/components/form/textarea-field";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import {
    DialogForm,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import {
    ASSIGN_NOTE_MAX,
    useAssignTicketController,
    type AssignTicketInput,
} from "@/features/support/hooks/useAssignTicketController";
import {
    SUMMARY_MAX,
    useEscalateTicketController,
} from "@/features/support/hooks/useEscalateTicketController";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";
import { ESCALATION_REASONS } from "@/features/support/ticketLabels";
import type {
    EscalateInput,
    EscalationReason,
    SupportTicket,
} from "@/features/support/types";
import type { SaveResult } from "@/lib/saving";

/** ASSUMED: the contract sets no limits (spec 0016; 10 from scope feature 32). */
const RESOLUTION_MIN = 10;
const RESOLUTION_MAX = 1000;

const REASON_OPTIONS = (
    Object.keys(ESCALATION_REASONS) as EscalationReason[]
).map(reason => ({ value: reason, label: ESCALATION_REASONS[reason] }));

type DialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Takes focus on close when the button that opened this is gone. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
};

type Holder = Pick<SupportTicket, "agentId" | "agentName">;
type OnAssign = (
    input: AssignTicketInput,
    agentName: string,
    /** Who held the ticket when the form opened. */
    from: string | null,
) => Promise<SaveResult>;

/** Assign Ticket, or Reassign Ticket once an agent holds it. */
export function AssignTicketDialog({
    holder,
    onSave,
    children,
    ...dialog
}: DialogProps & {
    holder: Holder;
    onSave: OnAssign;
    /** The dialog that opens above this one, when someone else changed it. */
    children: React.ReactNode;
}) {
    const reassign = Boolean(holder.agentId);
    return (
        <FormDialog
            {...dialog}
            title={reassign ? "Reassign Ticket" : "Assign Ticket"}
            description={`${reassign ? "Reassign" : "Assign"} this support ticket to an agent who will be responsible for handling and resolving the request.`}
        >
            <AssignForm holder={holder} onSave={onSave} />
            {children}
        </FormDialog>
    );
}

function AssignForm({ holder, onSave }: { holder: Holder; onSave: OnAssign }) {
    // Who held it when the form opened: the page reads the ticket again meanwhile.
    const [{ agentId, agentName }] = React.useState(holder);
    const admins = useQuery(pickersQueries.options("admins"));
    const active = admins.data ?? [];
    // Whoever holds the ticket is always in the list, so their name shows.
    const agents =
        agentId && agentName && !active.some(({ id }) => id === agentId)
            ? [{ id: agentId, name: agentName }, ...active]
            : active;
    const { formik } = useAssignTicketController({
        currentAgentId: agentId ?? null,
        onSave: async input => {
            const agent = agents.find(({ id }) => id === input.agentId);
            if (!agent) return "kept";
            return onSave(input, agent.name, formik.initialValues.agentId);
        },
    });

    return (
        <DialogForm
            formik={formik}
            submitLabel="Assign Ticket"
            blocked={admins.isPending ? "Loading the agents" : null}
        >
            <SelectField
                label="Assign to"
                placeholder="Select a support agent"
                required
                hint={
                    admins.isError && !admins.data
                        ? "We could not load the agents. Close this and try again."
                        : undefined
                }
                options={agents.map(({ id, name }) => ({
                    value: id,
                    label: name,
                    icon: (
                        <Avatar name={name} src={null} size="xs" decorative />
                    ),
                }))}
                field={formik.getFieldProps("agentId")}
                meta={formik.getFieldMeta("agentId")}
                helpers={formik.getFieldHelpers("agentId")}
            />
            <TextareaField
                label="Assignment note"
                placeholder="Add a note for the assigned agent…"
                rows={3}
                maxLength={ASSIGN_NOTE_MAX}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </DialogForm>
    );
}

/** Escalate to L3: forwards the ticket to the Super Admin platform team. */
export function EscalateTicketDialog({
    onSave,
    ...dialog
}: DialogProps & { onSave: (input: EscalateInput) => Promise<SaveResult> }) {
    return (
        <FormDialog
            {...dialog}
            title="Escalate to L3"
            description="This ticket will be forwarded to the Super Admin team for investigation."
        >
            <EscalateForm onSave={onSave} />
        </FormDialog>
    );
}

function EscalateForm({
    onSave,
}: {
    onSave: (input: EscalateInput) => Promise<SaveResult>;
}) {
    const { formik } = useEscalateTicketController({ onSave });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Escalate Ticket"
            blocked={null}
        >
            <RadioCardField
                label="Reason for escalation"
                required
                bordered
                options={REASON_OPTIONS}
                field={formik.getFieldProps("reason")}
                meta={formik.getFieldMeta("reason")}
                helpers={formik.getFieldHelpers("reason")}
            />
            <TextareaField
                label="Summary for platform team"
                placeholder="Explain why this issue needs platform investigation…"
                required
                rows={3}
                maxLength={SUMMARY_MAX}
                field={formik.getFieldProps("summary")}
                meta={formik.getFieldMeta("summary")}
            />
        </DialogForm>
    );
}

/** `warned`: the form showed that the platform team may still be working. */
type OnResolve = (note: string, warned: boolean) => Promise<SaveResult>;

/** Resolve Ticket: the resolution note closes the ticket. */
export function ResolveTicketDialog({
    ticket,
    onSave,
    ...dialog
}: DialogProps & {
    ticket: SupportTicket;
    onSave: OnResolve;
}) {
    return (
        <FormDialog
            {...dialog}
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
    ticket: SupportTicket;
    onSave: OnResolve;
}) {
    /** The page may learn that it went to L3 while the form is open. */
    const withPlatform = ticket.level === "L3";
    const { formik } = useTicketNoteController({
        min: RESOLUTION_MIN,
        max: RESOLUTION_MAX,
        requiredMessage: "Enter a resolution note",
        onSave: note => onSave(note, withPlatform),
    });
    return (
        <DialogForm formik={formik} submitLabel="Resolve Ticket" blocked={null}>
            <p className="bg-muted border-border text-foreground rounded-lg border px-4 py-3 text-base font-semibold text-pretty">
                {[ticket.reference, ticket.subject].filter(Boolean).join(" · ")}
            </p>
            {withPlatform && (
                <Alert tone="warning">
                    The platform team may still be working on this ticket.
                    Resolving it here may not stop their work.
                </Alert>
            )}
            <TextareaField
                label="Resolution note"
                placeholder="Describe how the issue was resolved…"
                hint="This note goes to the person who raised the ticket."
                required
                rows={5}
                maxLength={RESOLUTION_MAX}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </DialogForm>
    );
}
