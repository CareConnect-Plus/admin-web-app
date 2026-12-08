import type { Metadata } from "next";

import { EditRoleScreen } from "@/features/roles/components/EditRoleScreen";

export const metadata: Metadata = {
    title: "Edit role",
};

/** Edit a role, on both portals (spec 0007 AC-9). */
export default async function EditRolePage(
    props: PageProps<"/roles/edit/[roleId]">,
) {
    const { roleId } = await props.params;
    return <EditRoleScreen roleId={roleId} />;
}
