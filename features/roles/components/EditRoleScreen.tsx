"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LockIcon, SettingsIcon } from "lucide-react";

import { PageHeader } from "@/components/patterns/page";
import { QueryErrorState, StatePanel } from "@/components/patterns/states";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
    rolesMutations,
    rolesQueries,
} from "@/features/roles/api/rolesQueries";
import { RoleForm } from "@/features/roles/components/RoleForm";
import { RoleNotFound } from "@/features/roles/components/RoleDetailScreen";
import { useRoleFormController } from "@/features/roles/hooks/useRoleFormController";
import { roleFormFromDetail } from "@/features/roles/matrix";
import { useOwnRoleRefresh } from "@/features/roles/hooks/useOwnRoleRefresh";
import {
    BUILT_IN_REASON,
    deactivateWarning,
    losesRolesAccess,
    SELF_LOCKOUT_WARNING,
} from "@/features/roles/status";
import type { PermissionModule, RoleDetail } from "@/features/roles/types";
import { notify } from "@/lib/notify";

const breadcrumb = (roleId: string) => [
    { label: "Settings", icon: SettingsIcon },
    { label: "Roles", href: "/roles" },
    { label: "Role details", href: `/roles/${roleId}` },
    { label: "Edit role" },
];

/** Edit Role (spec 0007 AC-9, AC-10, AC-15, AC-17, AC-18). */
export function EditRoleScreen({ roleId }: { roleId: string }) {
    const detail = useQuery(rolesQueries.detail(roleId));

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Edit Role"
                description="Update this role's details and the permissions it grants."
                breadcrumb={breadcrumb(roleId)}
            />
            {detail.isPending ? (
                <EditRoleSkeleton />
            ) : detail.isError ? (
                detail.error.code === "ROLE_NOT_FOUND" ? (
                    <RoleNotFound />
                ) : (
                    <div className="border-border bg-card rounded-xl border shadow-xs">
                        <QueryErrorState
                            error={detail.error}
                            onRetry={() => void detail.refetch()}
                            title="We could not load this role"
                        />
                    </div>
                )
            ) : detail.data.editable ? (
                <EditRoleForm role={detail.data} />
            ) : (
                <BuiltInBlocked roleId={roleId} />
            )}
        </div>
    );
}

function EditRoleForm({ role }: { role: RoleDetail }) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const modules = useQuery(rolesQueries.modules());
    const update = useMutation(rolesMutations.update(queryClient));
    const ownRole = useOwnRoleRefresh();
    const back = `/roles/${role.id}`;

    // The form never reinitialises (AC-9). If the module list is not here
    // yet, the role's own rows seed it; a key the list lacks is never shown
    // and never sent.
    const seedModules: readonly PermissionModule[] =
        modules.data ??
        role.permissions.map(p => ({ key: p.module, label: p.label }));

    const controller = useRoleFormController({
        initialValues: roleFormFromDetail(role, seedModules),
        modules: modules.data,
        refetchModules: () => void modules.refetch(),
        save: input => update.mutateAsync({ id: role.id, input }),
        onSaved: async () => {
            // Your own role: pick up the new permissions before leaving, so
            // the nav and the route guard follow at once (AC-17).
            await ownRole.refreshIfOwn(role.id);
            notify.success("Role updated");
            router.push(back);
        },
        errorTitle: "Could not update role",
        onError: (code, message) => {
            if (code !== "SYSTEM_ROLE_LOCKED") return false;
            notify.error("Could not update role", message);
            router.push(back);
            return true;
        },
        confirmation: values => {
            if (ownRole.isOwnRole(role.id) && losesRolesAccess(values)) {
                return SELF_LOCKOUT_WARNING;
            }
            return role.status === "ACTIVE" &&
                !values.active &&
                role.adminsAssigned.count > 0
                ? deactivateWarning(role.name, role.adminsAssigned.count)
                : null;
        },
    });

    return (
        <RoleForm
            controller={controller}
            modules={modules}
            submitLabel="Save Changes"
            cancelHref={back}
            submitBlockedReason={
                controller.dirty ? undefined : "No changes yet"
            }
        />
    );
}

/** AC-15: a built in role's edit URL never shows the form. */
function BuiltInBlocked({ roleId }: { roleId: string }) {
    return (
        <div className="border-border bg-card rounded-xl border shadow-xs">
            <StatePanel
                icon={LockIcon}
                title={BUILT_IN_REASON}
                action={
                    <Link
                        href={`/roles/${roleId}`}
                        className={buttonVariants({
                            variant: "secondary",
                            size: "sm",
                        })}
                    >
                        Back to role
                    </Link>
                }
            />
        </div>
    );
}

function EditRoleSkeleton() {
    return (
        <div
            aria-busy="true"
            className="grid items-start gap-6 lg:grid-cols-[437px_minmax(0,1fr)]"
        >
            <span className="sr-only" role="status">
                Loading role
            </span>
            <div className="flex flex-col gap-6">
                <Skeleton className="h-16 rounded-lg" />
                <Skeleton className="h-28 rounded-lg" />
                <Skeleton className="h-20 rounded-lg" />
            </div>
            <Skeleton className="h-96 rounded-xl" />
        </div>
    );
}
