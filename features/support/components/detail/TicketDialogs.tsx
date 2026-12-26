"use client";

import * as React from "react";
import type { FormikProps } from "formik";

import { Form } from "@/components/form/form";
import { RadioCardField } from "@/components/form/radio-card-field";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    ASSIGN_NOTE_MAX,
    useAssignTicketController,
    type AssignTicketInput,
} from "@/features/support/hooks/useAssignTicketController";
import {
    SUMMARY_MAX,
    useEscalateTicketController,
    type EscalateTicketInput,
} from "@/features/support/hooks/useEscalateTicketController";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";
import {
    ESCALATION_REASONS,
    SUPPORT_AGENTS_STUB,
    type EscalationReason,
    type SupportAgent,
    type SupportTicket,
} from "@/features/support/stubs/tickets";

/** ASSUMED: the resolution note limits (spec 0016; 10 from scope feature 32). */
export const RESOLUTION_MIN = 10;
export const RESOLUTION_MAX = 1000;

const AGENT_OPTIONS = SUPPORT_AGENTS_STUB.map(agent => ({
    value: agent.id,
    label: agent.name,
    icon: <Avatar name={agent.name} src={null} size="xs" decorative />,
}));

const REASON_OPTIONS = (
    Object.keys(ESCALATION_REASONS) as EscalationReason[]
).map(reason => ({ value: reason, label: ESCALATION_REASONS[reason] }));

type DialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/**
 * The Figma ticket modal: 400px, title and supporting line, the form, then
 * Cancel and the action as two equal buttons. Closing resets the form, and
 * nothing closes it while the action runs.
 */
function TicketFormDialog<Values extends object>({
    open,
    onOpenChange,
    title,
    description,
    formik,
    isLoading,
    actionLabel,
    children,
}: DialogProps & {
    title: string;
    description: string;
    formik: FormikProps<Values>;
    isLoading: boolean;
    actionLabel: string;
    children: React.ReactNode;
}) {
    const close = () => {
        onOpenChange(false);
        formik.resetForm();
    };

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                if (next) onOpenChange(true);
                else close();
            }}
        >
            <DialogContent>
                <DialogHeader className="pr-8">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-4">
                    {children}
                    <DialogFooter className="grid grid-cols-2 pt-4 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <SubmitButton
                            formik={formik}
                            loading={isLoading}
                            size="lg"
                        >
                            {actionLabel}
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

/** Assign Ticket, or Reassign Ticket once an agent holds it. */
export function AssignTicketDialog({
    open,
    onOpenChange,
    currentAgent,
    onSave,
}: DialogProps & {
    currentAgent: SupportAgent | null;
    onSave: (input: AssignTicketInput) => Promise<void>;
}) {
    const reassign = currentAgent !== null;
    const { formik, isLoading } = useAssignTicketController({
        currentAgentId: currentAgent?.id ?? null,
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
        },
    });

    return (
        <TicketFormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={reassign ? "Reassign Ticket" : "Assign Ticket"}
            description={`${reassign ? "Reassign" : "Assign"} this support ticket to an agent who will be responsible for handling and resolving the request.`}
            formik={formik}
            isLoading={isLoading}
            actionLabel="Assign Ticket"
        >
            <SelectField
                label="Assign to"
                placeholder="Select a support agent"
                required
                options={AGENT_OPTIONS}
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
        </TicketFormDialog>
    );
}

/** Escalate to L3: forwards the ticket to the Super Admin platform team. */
export function EscalateTicketDialog({
    open,
    onOpenChange,
    onSave,
}: DialogProps & {
    onSave: (input: EscalateTicketInput) => Promise<void>;
}) {
    const { formik, isLoading } = useEscalateTicketController({
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
        },
    });

    return (
        <TicketFormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Escalate to L3"
            description="This ticket will be forwarded to the Super Admin team for investigation."
            formik={formik}
            isLoading={isLoading}
            actionLabel="Escalate Ticket"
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
        </TicketFormDialog>
    );
}

/** Resolve Ticket: the resolution note closes the ticket. */
export function ResolveTicketDialog({
    open,
    onOpenChange,
    ticket,
    onSave,
}: DialogProps & {
    ticket: SupportTicket;
    onSave: (note: string) => Promise<void>;
}) {
    const { formik, isLoading } = useTicketNoteController({
        min: RESOLUTION_MIN,
        max: RESOLUTION_MAX,
        requiredMessage: "Enter a resolution note",
        onSave: async note => {
            await onSave(note);
            onOpenChange(false);
        },
    });

    return (
        <TicketFormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Resolve Ticket"
            description="Confirm that the reported issue has been addressed before resolving this ticket."
            formik={formik}
            isLoading={isLoading}
            actionLabel="Resolve Ticket"
        >
            <p className="bg-muted border-border text-foreground rounded-lg border px-4 py-3 text-base font-semibold text-pretty">
                {`${ticket.ref} · ${ticket.subject}`}
            </p>
            <TextareaField
                label="Resolution note"
                placeholder="Describe how the issue was resolved…"
                required
                rows={5}
                maxLength={RESOLUTION_MAX}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </TicketFormDialog>
    );
}
