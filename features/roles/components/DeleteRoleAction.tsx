"use client";

import { Trash2Icon, TrashIcon } from "lucide-react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { BlockingDialog, ConfirmDialog } from "@/components/patterns/dialogs";
import { Button } from "@/components/ui/button";
import { useDeleteRole } from "@/features/roles/hooks/useDeleteRole";
import { BUILT_IN_REASON } from "@/features/roles/status";
import type { RoleDetail } from "@/features/roles/types";

/**
 * The Delete button on role details, with its confirm and blocking dialogs
 * (spec 0007 AC-14, AC-15). The caller wraps it in `<Can>` (AC-16).
 */
export function DeleteRoleAction({ role }: { role: RoleDetail }) {
    const del = useDeleteRole(role);
    const holders = del.blockedDialog.holders;

    const button = (
        <Button variant="secondary" size="lg" onClick={del.onDelete}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            Delete
        </Button>
    );

    if (!role.deletable) {
        return (
            <DisabledReason reason={BUILT_IN_REASON}>{button}</DisabledReason>
        );
    }

    return (
        <>
            {button}
            <ConfirmDialog
                {...del.confirmDialog}
                tone="danger"
                title="Delete role?"
                description={
                    <>
                        Are you sure you want to delete the{" "}
                        <strong className="text-foreground font-semibold">
                            {role.name}
                        </strong>{" "}
                        role? <br />
                        This action cannot be undone. Users currently assigned
                        to this role will need to be reassigned before the role
                        can be deleted.
                    </>
                }
                confirmLabel="Delete role"
            />
            <BlockingDialog
                open={del.blockedDialog.open}
                onOpenChange={del.blockedDialog.onOpenChange}
                icon={TrashIcon}
                title="Role cannot be deleted"
                description={
                    <>
                        {`This role is currently assigned to ${holders} ${holders === 1 ? "user" : "users"}.`}{" "}
                        <br />
                        Reassign these users to another role before deleting it.
                    </>
                }
            />
        </>
    );
}
