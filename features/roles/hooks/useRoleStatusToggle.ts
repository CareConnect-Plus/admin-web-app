"use client";

import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { rolesKeys, rolesMutations } from "@/features/roles/api/rolesQueries";
import { useOwnRoleRefresh } from "@/features/roles/hooks/useOwnRoleRefresh";
import {
    deactivateWarning,
    SELF_LOCKOUT_WARNING,
} from "@/features/roles/status";
import type { RoleDetail, RoleStatus } from "@/features/roles/types";
import { messageOf, toApiClientError } from "@/lib/api/errors";
import { notify } from "@/lib/notify";

const ERROR_TITLE = "Could not change role status";

type Warning = { title: string; description: string; confirmLabel: string };

/**
 * The details page Role Status switch (spec 0007 AC-13, AC-15, AC-17).
 *
 * The switch follows `detail.status`. Once a change is confirmed it shows the
 * new position while the request runs and ignores clicks; on failure it goes
 * back and an error toasts. Turning off a role with holders asks first, and a
 * change that locks you out of Roles asks with the lockout warning instead.
 */
export function useRoleStatusToggle(role: RoleDetail) {
    const queryClient = useQueryClient();
    const mutation = useMutation(rolesMutations.updateStatus(queryClient));
    const { isOwnRole, refreshIfOwn } = useOwnRoleRefresh();
    // The text stays after closing, so the dialog never blanks as it fades.
    const [warning, setWarning] = React.useState<Warning | null>(null);
    const [warningOpen, setWarningOpen] = React.useState(false);

    const busy = mutation.isPending;
    const checked = busy
        ? mutation.variables.status === "ACTIVE"
        : role.status === "ACTIVE";

    /** Sends the change. Rethrows, so a dialog that ran it stays open. */
    const apply = async (status: RoleStatus) => {
        try {
            await mutation.mutateAsync({ id: role.id, status });
        } catch (caught) {
            const error = toApiClientError(caught);
            notify.error(ERROR_TITLE, messageOf(error));
            if (error.code === "SYSTEM_ROLE_LOCKED") {
                // The role turned out to be built in: show it as it is. The
                // dialog, if one ran this, closes on the resolve.
                void queryClient.invalidateQueries({
                    queryKey: rolesKeys.detail(role.id),
                });
                return;
            }
            throw error;
        }
        await refreshIfOwn(role.id);
        notify.success(
            status === "ACTIVE" ? "Role activated" : "Role deactivated",
        );
    };

    const warningFor = (status: RoleStatus): Warning | null => {
        if (status === "ACTIVE") return null;
        // Inactive always takes your own access away (AC-17).
        if (isOwnRole(role.id)) {
            return SELF_LOCKOUT_WARNING;
        }
        const holders = role.adminsAssigned.count;
        return holders > 0 ? deactivateWarning(role.name, holders) : null;
    };

    const onCheckedChange = (next: boolean) => {
        if (busy) return;
        const status: RoleStatus = next ? "ACTIVE" : "INACTIVE";
        const ask = warningFor(status);
        if (ask) {
            setWarning(ask);
            setWarningOpen(true);
            return;
        }
        // The toast already told the admin; the switch is back in place.
        apply(status).catch(() => {});
    };

    return {
        checked,
        busy,
        onCheckedChange,
        /** Props for the warning `ConfirmDialog`. */
        confirmDialog: {
            open: warningOpen,
            onOpenChange: setWarningOpen,
            tone: "warning" as const,
            title: warning?.title ?? "",
            description: warning?.description ?? "",
            confirmLabel: warning?.confirmLabel ?? "",
            onConfirm: () => apply("INACTIVE"),
        },
    };
}
