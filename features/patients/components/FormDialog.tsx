"use client";

import * as React from "react";
import type { FormikProps } from "formik";

import { Form } from "@/components/form/form";
import { SubmitButton } from "@/components/form/submit-button";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { useDialogAction } from "@/components/patterns/dialogs/action-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const FIELD = "gap-1 [&>label]:leading-4.5";
/** The Figma dialog boxes: 44px high, 6px corners, 4px under the label. */
export const DIALOG_FIELD = `${FIELD} **:data-[slot=input]:h-11 **:data-[slot=input]:rounded-sm **:data-[slot=input]:px-3 **:data-[slot=select-trigger]:h-11 **:data-[slot=select-trigger]:rounded-sm **:data-[slot=select-trigger]:px-3 [&_button_svg]:size-5 **:data-[slot=popover-trigger]:h-11 **:data-[slot=popover-trigger]:rounded-sm **:data-[slot=popover-trigger]:px-3 **:data-[slot=textarea]:rounded-sm **:data-[slot=textarea]:px-3`;

type DialogState = { close: () => void; setBusy: (busy: boolean) => void };
const DialogStateContext = React.createContext<DialogState | null>(null);

/**
 * The Figma 400px form dialog. Put the component that owns the form inside it:
 * the form starts fresh each time the dialog opens, and nothing closes the
 * dialog while a save is running.
 */
export function FormDialog({
    open,
    onOpenChange,
    title,
    description,
    returnFocusTo,
    keepFocus = false,
    className,
    children,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
    /** Another dialog opens as this one closes, so leave the focus to it. */
    keepFocus?: boolean;
    /** For a wider dialog, such as Schedule Review. */
    className?: string;
    children: React.ReactNode;
}) {
    const [busy, setBusy] = React.useState(false);
    const { finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });

    return (
        <Dialog open={open} onOpenChange={next => !busy && onOpenChange(next)}>
            <DialogContent
                className={cn(
                    "gap-6 data-nested-dialog-open:brightness-50",
                    className,
                )}
                finalFocus={() => !keepFocus && finalFocus()}
            >
                <DialogHeader className="gap-0.5">
                    <DialogTitle className="leading-[normal] font-bold">
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-base leading-[normal]">
                        {description}
                    </DialogDescription>
                </DialogHeader>
                <DialogStateContext
                    value={{ close: () => onOpenChange(false), setBusy }}
                >
                    {children}
                </DialogStateContext>
            </DialogContent>
        </Dialog>
    );
}

/** The form inside a `FormDialog`: its fields, then Cancel and the action. */
export function DialogForm<Values>({
    formik,
    submitLabel,
    blocked,
    destructive = false,
    children,
}: {
    formik: FormikProps<Values>;
    submitLabel: string;
    /** Why the action cannot run yet, or null when it can. */
    blocked: string | null;
    destructive?: boolean;
    children: React.ReactNode;
}) {
    const dialog = React.use(DialogStateContext);
    const { isSubmitting } = formik;
    const setBusy = dialog?.setBusy;
    React.useEffect(() => {
        setBusy?.(isSubmitting);
        return () => setBusy?.(false);
    }, [isSubmitting, setBusy]);

    const submit = (
        <SubmitButton
            formik={formik}
            size="lg"
            variant={destructive ? "destructive" : "primary"}
            className="px-2 font-semibold"
        >
            {submitLabel}
        </SubmitButton>
    );

    return (
        <Form formik={formik} className="gap-0">
            <div className="flex flex-col gap-4">{children}</div>
            <div className="mt-14 grid grid-cols-2 gap-3">
                <Button
                    variant="secondary"
                    size="lg"
                    className="font-semibold"
                    disabled={isSubmitting}
                    onClick={dialog?.close}
                >
                    Cancel
                </Button>
                {blocked ? (
                    <DisabledReason reason={blocked}>{submit}</DisabledReason>
                ) : (
                    submit
                )}
            </div>
        </Form>
    );
}

export const FILL_FIRST = "Fill in the required fields first";
export const NO_CHANGES = "No changes yet";
