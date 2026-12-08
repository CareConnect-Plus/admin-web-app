"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { rolesKeys, rolesMutations } from "@/features/roles/api/rolesQueries";
import type { RoleDetail } from "@/features/roles/types";
import { messageOf, toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

const ERROR_TITLE = "Could not delete role";

/** The holder count a `409 ROLE_IN_USE` carries, if it is a number. */
function assignedUsersOf(details: Record<string, unknown> | undefined) {
    const value = details?.assignedUsers;
    return typeof value === "number" ? value : null;
}

/**
 * Delete on the role details page (spec 0007 AC-14, AC-15, AC-18). A role
 * with holders opens the blocking dialog; otherwise the danger confirm runs
 * the delete. A race `409 ROLE_IN_USE` swaps the confirm for the block.
 */
export function useDeleteRole(role: RoleDetail) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const mutation = useMutation(rolesMutations.remove(queryClient));
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [blockedOpen, setBlockedOpen] = React.useState(false);
    const [holders, setHolders] = React.useState(role.adminsAssigned.count);

    const openBlocked = (count: number) => {
        setHolders(count);
        setBlockedOpen(true);
    };

    const onDelete = () => {
        if (role.adminsAssigned.count > 0) {
            openBlocked(role.adminsAssigned.count);
            return;
        }
        setConfirmOpen(true);
    };

    const onConfirm = async () => {
        try {
            await mutation.mutateAsync(role.id);
        } catch (caught) {
            const error = toApiClientError(caught);
            if (error.code === "ROLE_IN_USE") {
                // Resolving closes the confirm; the block takes its place.
                openBlocked(
                    assignedUsersOf(error.details) ?? role.adminsAssigned.count,
                );
                void queryClient.invalidateQueries({
                    queryKey: rolesKeys.detail(role.id),
                });
                return;
            }
            notify.error(ERROR_TITLE, messageOf(error));
            if (error.code === "SYSTEM_ROLE_LOCKED") {
                // Already on the role: close and show it as it is.
                void queryClient.invalidateQueries({
                    queryKey: rolesKeys.detail(role.id),
                });
                return;
            }
            throw error;
        }
        notify.success("Role deleted");
        router.push("/roles");
    };

    return {
        onDelete,
        confirmDialog: {
            open: confirmOpen,
            onOpenChange: setConfirmOpen,
            onConfirm,
        },
        blockedDialog: {
            open: blockedOpen,
            onOpenChange: setBlockedOpen,
            holders,
        },
    };
}
