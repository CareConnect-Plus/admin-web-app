"use client";

import type * as React from "react";
import type { FormikProps } from "formik";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
import { useDialogAction } from "@/components/patterns/dialogs/action-dialog";
import { DisabledReason } from "@/components/patterns/disabled-reason";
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
import type { EscalatedTicket, Engineer } from "@/features/escalations/types";
import {
    ASSIGN_NOTE_MAX,
    useAssignTicketController,
} from "@/features/support/hooks/useAssignTicketController";
import { useTicketNoteController } from "@/features/support/hooks/useTicketNoteController";

/** ASSUMED: the contract sets no limits, so these match spec 0016. */
const RESOLUTION_MIN = 10;
const RESOLUTION_MAX = 1000;

/** This Figma draws 48px controls with a 6px radius, 4px under the label. */
const FIELD_CLASS =
    "gap-1 [&>label]:leading-4.5 [&>button]:h-12 [&>button]:rounded-sm [&>button]:px-2.75 [&>button_svg]:size-5 [&>textarea]:rounded-sm [&>textarea]:px-2.75 [&>textarea]:py-2.75 [&>textarea]:leading-4.5";

type TicketDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    ticket: EscalatedTicket;
    /** Takes focus on close when the button that opened this is gone. */
    returnFocusTo: React.RefObject<HTMLElement | null>;
};

/**
 * The Figma ticket modal: title and supporting line, the form, then Cancel and
 * the action as equal buttons. The action is greyed out, and says why, until
 * there is something to send. Nothing closes it while the action runs.
 */
function TicketDialog<Values extends object>({
    open,
    onOpenChange,
    returnFocusTo,
    title,
    description,
    formik,
    isLoading,
    actionLabel,
    blockedReason,
    children,
}: Omit<TicketDialogProps, "ticket"> & {
    title: string;
    description: string;
    formik: FormikProps<Values>;
    isLoading: boolean;
    actionLabel: string;
    blockedReason: string | null;
    children: React.ReactNode;
}) {
    const { finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });
    const change = (next: boolean) => {
        if (isLoading) return;
        onOpenChange(next);
        if (!next) formik.resetForm();
    };
    const submit = (
        <SubmitButton
            formik={formik}
            loading={isLoading}
            size="lg"
            className="font-semibold"
        >
            {actionLabel}
        </SubmitButton>
    );

    return (
        <Dialog open={open} onOpenChange={change}>
            <DialogContent
                finalFocus={finalFocus}
                className="gap-6 [&>[data-slot=dialog-close]_svg]:size-6"
            >
                <DialogHeader className="gap-0.5 pr-0">
                    <DialogTitle className="pr-10 leading-[normal] font-bold">
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="gap-4">
                    {children}
                    <DialogFooter className="grid grid-cols-2 pt-10 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            className="font-semibold"
                            disabled={isLoading}
                            onClick={() => change(false)}
                        >
                            Cancel
                        </Button>
                        {blockedReason ? (
                            <DisabledReason reason={blockedReason}>
                                {submit}
                            </DisabledReason>
                        ) : (
                            submit
                        )}
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

/**
 * Assign Ticket (Figma nodes 4604:121844 and 4604:121924), or Reassign Ticket
 * once an engineer holds it (4604:121863). Closes itself once `onSave`
 * resolves.
 */
export function AssignTicketDialog({
    ticket,
    engineers,
    onSave,
    ...dialog
}: TicketDialogProps & {
    engineers: readonly Engineer[];
    onSave: (engineer: Engineer, note: string | null) => Promise<void>;
}) {
    const { engineerId, engineerName } = ticket;
    // Whoever holds the ticket is always in the list, so their name shows.
    const options =
        engineerId && engineerName && !engineers.some(e => e.id === engineerId)
            ? [{ id: engineerId, name: engineerName }, ...engineers]
            : engineers;

    const { formik, isLoading } = useAssignTicketController({
        currentAgentId: engineerId,
        onSave: async ({ agentId, note }) => {
            const engineer = options.find(e => e.id === agentId);
            if (!engineer) return;
            await onSave(engineer, note);
            dialog.onOpenChange(false);
            formik.resetForm();
        },
    });
    const chosen = formik.values.agentId;

    return (
        <TicketDialog
            {...dialog}
            title={engineerId ? "Reassign Ticket" : "Assign Ticket"}
            description={`${engineerId ? "Reassign" : "Assign"} this support ticket to an agent who will be responsible for handling and resolving the request.`}
            formik={formik}
            isLoading={isLoading}
            actionLabel="Assign Ticket"
            blockedReason={
                !chosen
                    ? "Choose an agent first"
                    : chosen === engineerId
                      ? "Choose a different agent first"
                      : null
            }
        >
            <SelectField
                label="Assign to"
                placeholder="Select a support agent"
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
        </TicketDialog>
    );
}

/** Resolve Ticket (Figma nodes 4604:121882 and 4604:121903): needs a note. */
export function ResolveTicketDialog({
    ticket,
    onSave,
    ...dialog
}: TicketDialogProps & { onSave: (note: string) => Promise<void> }) {
    const { formik, isLoading } = useTicketNoteController({
        min: RESOLUTION_MIN,
        max: RESOLUTION_MAX,
        requiredMessage: "Enter a resolution note",
        onSave: async note => {
            await onSave(note);
            dialog.onOpenChange(false);
        },
    });

    return (
        <TicketDialog
            {...dialog}
            title="Resolve Ticket"
            description="Confirm that the reported issue has been addressed before resolving this ticket."
            formik={formik}
            isLoading={isLoading}
            actionLabel="Resolve Ticket"
            blockedReason={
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
                maxLength={RESOLUTION_MAX}
                className={`${FIELD_CLASS} [&>textarea]:h-33 [&>textarea]:min-h-33`}
                field={formik.getFieldProps("note")}
                meta={formik.getFieldMeta("note")}
            />
        </TicketDialog>
    );
}
