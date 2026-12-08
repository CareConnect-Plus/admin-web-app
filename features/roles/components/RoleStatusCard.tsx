"use client";

import * as React from "react";

import { DisabledReason } from "@/components/patterns/disabled-reason";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Switch } from "@/components/ui/switch";
import { Can } from "@/features/permissions/components/Can";
import { useRoleStatusToggle } from "@/features/roles/hooks/useRoleStatusToggle";
import { BUILT_IN_REASON, ROLES_CONFIGURE } from "@/features/roles/status";
import type { RoleDetail } from "@/features/roles/types";

/**
 * The details page Role Status card (spec 0007 AC-11, AC-13, AC-15, AC-16):
 * the status line, and for admins who may configure access, the switch that
 * changes it straight away. A built in role's switch stays visible, blocked
 * with the reason.
 */
export function RoleStatusCard({ role }: { role: RoleDetail }) {
    const titleId = React.useId();
    const hintId = React.useId();
    const toggle = useRoleStatusToggle(role);
    const active = toggle.checked;

    const control = (
        <Switch
            aria-labelledby={titleId}
            aria-describedby={hintId}
            aria-busy={toggle.busy || undefined}
            checked={active}
            onCheckedChange={toggle.onCheckedChange}
        />
    );

    return (
        <section
            aria-labelledby={titleId}
            className="border-border bg-card flex items-center justify-between gap-4 rounded-xl border p-4 shadow-sm"
        >
            <div className="flex min-w-0 flex-col gap-1">
                <h2
                    id={titleId}
                    className="text-foreground text-base font-semibold"
                >
                    Role Status
                </h2>
                <p id={hintId} className="text-muted-foreground text-sm">
                    {active
                        ? "Active - Users can be assigned this role"
                        : "Inactive - Users cannot be assigned this role"}
                </p>
            </div>
            <Can permission={ROLES_CONFIGURE}>
                {role.editable ? (
                    control
                ) : (
                    <DisabledReason reason={BUILT_IN_REASON}>
                        {control}
                    </DisabledReason>
                )}
                <ConfirmDialog {...toggle.confirmDialog} />
            </Can>
        </section>
    );
}
