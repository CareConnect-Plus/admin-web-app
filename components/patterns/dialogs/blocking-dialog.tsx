"use client";

import * as React from "react";
import Link from "next/link";
import { BanIcon, type LucideIcon } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

import {
    ActionDialogFooter,
    ActionDialogShell,
    useDialogAction,
} from "./action-dialog";

type BlockingDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: React.ReactNode;
    /** An internal route that fixes the block, for example reassigning users. */
    nextStep?: { label: string; href: string };
    /** Overrides the ban sign, when the design shows the blocked action's icon. */
    icon?: LucideIcon;
    returnFocusTo?: React.RefObject<HTMLElement | null>;
};

/**
 * Explains why an action cannot happen, when one short line is not enough
 * (that case is `DisabledReason`). One "Close" button, focused first, and no
 * destructive button. The optional next step closes the dialog and navigates.
 */
function BlockingDialog({
    open,
    onOpenChange,
    title,
    description,
    nextStep,
    icon = BanIcon,
    returnFocusTo,
}: BlockingDialogProps) {
    const closeRef = React.useRef<HTMLButtonElement>(null);
    const { handleOpenChange, finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });

    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={handleOpenChange}
            tone="danger"
            icon={icon}
            title={title}
            description={description}
            pending={false}
            initialFocus={closeRef}
            finalFocus={finalFocus}
            showCloseButton={false}
        >
            {nextStep ? (
                <ActionDialogFooter>
                    <Button
                        ref={closeRef}
                        variant="secondary"
                        onClick={() => onOpenChange(false)}
                    >
                        Close
                    </Button>
                    <Link
                        href={nextStep.href}
                        className={buttonVariants({ variant: "primary" })}
                        onClick={() => onOpenChange(false)}
                    >
                        {nextStep.label}
                    </Link>
                </ActionDialogFooter>
            ) : (
                <Button
                    ref={closeRef}
                    variant="secondary"
                    className="w-full"
                    onClick={() => onOpenChange(false)}
                >
                    Close
                </Button>
            )}
        </ActionDialogShell>
    );
}

export { BlockingDialog };
export type { BlockingDialogProps };
