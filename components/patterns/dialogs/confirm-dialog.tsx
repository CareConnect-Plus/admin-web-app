"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";

import {
    ActionDialogFooter,
    ActionDialogShell,
    confirmVariant,
    useDialogAction,
    type ActionDialogProps,
} from "./action-dialog";

/**
 * Asks before a risky action. Focus starts on Cancel. While `onConfirm`
 * runs, the action button shows loading and nothing can close the dialog.
 *
 * ```tsx
 * <ConfirmDialog
 *     open={open}
 *     onOpenChange={setOpen}
 *     tone="danger"
 *     title="Delete role?"
 *     description="Admins with this role will lose its permissions."
 *     confirmLabel="Delete role"
 *     onConfirm={() => deleteRole.mutateAsync(id)}
 * />
 * ```
 */
function ConfirmDialog({
    open,
    onOpenChange,
    tone,
    title,
    description,
    confirmLabel,
    onConfirm,
    returnFocusTo,
}: ActionDialogProps) {
    const cancelRef = React.useRef<HTMLButtonElement>(null);
    const { pending, run, handleOpenChange, finalFocus } = useDialogAction({
        open,
        onOpenChange,
        returnFocusTo,
    });

    return (
        <ActionDialogShell
            kind="alert"
            open={open}
            onOpenChange={handleOpenChange}
            tone={tone}
            title={title}
            description={description}
            pending={pending}
            initialFocus={cancelRef}
            finalFocus={finalFocus}
        >
            <ActionDialogFooter>
                <Button
                    ref={cancelRef}
                    variant="secondary"
                    disabled={pending}
                    onClick={() => onOpenChange(false)}
                >
                    Cancel
                </Button>
                <Button
                    variant={confirmVariant(tone)}
                    loading={pending}
                    onClick={() => run(onConfirm)}
                >
                    {confirmLabel}
                </Button>
            </ActionDialogFooter>
        </ActionDialogShell>
    );
}

export { ConfirmDialog };
