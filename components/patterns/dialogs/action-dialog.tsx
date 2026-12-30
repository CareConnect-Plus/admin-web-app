"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
    CheckIcon,
    InfoIcon,
    TrashIcon,
    TriangleAlertIcon,
    XIcon,
    type LucideIcon,
} from "lucide-react";

import { AlertDialog } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type DialogTone = "danger" | "warning" | "info" | "success";

/** What every action dialog takes (the ConfirmDialog contract). */
export type ActionDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    tone: DialogTone;
    title: string;
    description: React.ReactNode;
    confirmLabel: string;
    /**
     * Resolve on success (the dialog closes itself). Reject on failure (the
     * dialog goes back to idle and stays open). Show the error toast, then
     * rethrow: never swallow the error.
     */
    onConfirm: () => Promise<void>;
    /**
     * Where focus goes on close when the element that opened the dialog is
     * gone (a deleted row, say): usually the table or the page heading.
     */
    returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/** Base UI passes event details too; the dialogs only need the flag. */
type RootChange = (open: boolean) => void;

/**
 * The shared dialog state machine: idle → pending → closed (on resolve) or
 * back to idle (on reject). While pending, Escape, outside clicks and the
 * close buttons do nothing. Also records what opened the dialog so focus can
 * go back to it, or to `returnFocusTo` when it no longer exists.
 */
export function useDialogAction({
    open,
    onOpenChange,
    returnFocusTo,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
}) {
    const [pending, setPending] = React.useState(false);
    const pendingRef = React.useRef(false);
    const openerRef = React.useRef<HTMLElement | null>(null);

    // A layout effect runs before Base UI moves focus into the popup, so the
    // active element is still the control that opened it.
    React.useLayoutEffect(() => {
        if (!open) return;
        const active = document.activeElement;
        openerRef.current =
            active instanceof HTMLElement && active !== document.body
                ? active
                : null;
    }, [open]);

    const handleOpenChange: RootChange = next => {
        if (!next && pendingRef.current) return;
        onOpenChange(next);
    };

    const run = async (action: () => Promise<void>) => {
        if (pendingRef.current) return;
        pendingRef.current = true;
        setPending(true);
        try {
            await action();
            pendingRef.current = false;
            setPending(false);
            onOpenChange(false);
        } catch {
            // The caller has already shown the error toast. Stay open.
            pendingRef.current = false;
            setPending(false);
        }
    };

    const finalFocus = () => {
        const opener = openerRef.current;
        if (opener?.isConnected) return opener;
        return returnFocusTo?.current ?? true;
    };

    return { pending, run, handleOpenChange, finalFocus };
}

const toneStyles: Record<DialogTone, { icon: LucideIcon; className: string }> =
    {
        danger: { icon: TrashIcon, className: "bg-danger-tint text-danger" },
        warning: {
            icon: TriangleAlertIcon,
            className: "bg-warning-tint text-warning",
        },
        info: { icon: InfoIcon, className: "bg-info-tint text-info" },
        success: {
            icon: CheckIcon,
            className: "bg-success-tint text-success",
        },
    };

/** The confirm button's variant for a tone. */
export function confirmVariant(tone: DialogTone) {
    return tone === "danger" ? "destructive" : "primary";
}

type ActionDialogShellProps = {
    /** `alert` ignores outside clicks; `dialog` allows them when idle. */
    kind: "alert" | "dialog";
    open: boolean;
    onOpenChange: RootChange;
    tone: DialogTone;
    /** Overrides the tone's default icon (BlockingDialog uses a ban sign). */
    icon?: LucideIcon;
    title: string;
    description: React.ReactNode;
    pending: boolean;
    initialFocus: React.RefObject<HTMLElement | null>;
    finalFocus: () => HTMLElement | boolean;
    /** 400px by default; 480px for dialogs with an input. */
    wide?: boolean;
    showCloseButton?: boolean;
    children: React.ReactNode;
};

/**
 * The Figma modal: tone icon in a tinted square, title, body, then the
 * caller's content and actions. Titles and bodies wrap, never overflow.
 */
export function ActionDialogShell({
    kind,
    open,
    onOpenChange,
    tone,
    icon,
    title,
    description,
    pending,
    initialFocus,
    finalFocus,
    wide,
    showCloseButton = true,
    children,
}: ActionDialogShellProps) {
    const Root = kind === "alert" ? AlertDialog : Dialog;
    const Icon = icon ?? toneStyles[tone].icon;

    return (
        <Root
            open={open}
            onOpenChange={onOpenChange}
            disablePointerDismissal={pending || undefined}
        >
            <DialogContent
                showCloseButton={false}
                initialFocus={initialFocus}
                finalFocus={finalFocus}
                aria-busy={pending || undefined}
                className={cn(wide && "sm:max-w-[480px]")}
            >
                <DialogHeader className="gap-4">
                    <span
                        aria-hidden="true"
                        className={cn(
                            "flex size-10 items-center justify-center rounded-lg [&_svg]:size-5",
                            toneStyles[tone].className,
                        )}
                    >
                        <Icon />
                    </span>
                    <div className="flex flex-col gap-1">
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription render={<div />}>
                            {description}
                        </DialogDescription>
                    </div>
                </DialogHeader>
                {children}
                {showCloseButton && (
                    <DialogPrimitive.Close
                        disabled={pending}
                        render={
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Close"
                                className="absolute top-4 right-4"
                            />
                        }
                    >
                        <XIcon aria-hidden="true" />
                    </DialogPrimitive.Close>
                )}
            </DialogContent>
        </Root>
    );
}

/** Two equal width buttons, as in the Figma modals. */
export function ActionDialogFooter({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            {children}
        </div>
    );
}
