"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { SettingsIcon } from "lucide-react";

import { PageHeader } from "@/components/patterns/page";
import {
    rolesMutations,
    rolesQueries,
} from "@/features/roles/api/rolesQueries";
import { RoleForm } from "@/features/roles/components/RoleForm";
import { useRoleFormController } from "@/features/roles/hooks/useRoleFormController";
import { emptyRoleForm } from "@/features/roles/matrix";
import { notify } from "@/lib/notify";

/** Create New Role (spec 0007 AC-5 to AC-8, AC-10). */
export function CreateRoleScreen() {
    const router = useRouter();
    const queryClient = useQueryClient();
    const modules = useQuery(rolesQueries.modules());
    const create = useMutation(rolesMutations.create(queryClient));

    const controller = useRoleFormController({
        // Rows missing from the matrix count as unticked, so the form can
        // open before the module list arrives.
        initialValues: emptyRoleForm([]),
        modules: modules.data,
        refetchModules: () => void modules.refetch(),
        save: input => create.mutateAsync(input),
        onSaved: () => {
            notify.success("Role created");
            router.push("/roles");
        },
        errorTitle: "Could not create role",
    });

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title="Create New Role"
                description="Define a role and manage the permissions users will have across your organization"
                breadcrumb={[
                    { label: "Settings", icon: SettingsIcon },
                    { label: "Roles", href: "/roles" },
                    { label: "Create role" },
                ]}
            />
            <RoleForm
                controller={controller}
                modules={modules}
                submitLabel="Save Role"
                cancelHref="/roles"
            />
        </div>
    );
}
