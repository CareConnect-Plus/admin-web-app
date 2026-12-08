import type { Metadata } from "next";

import { RoleDetailScreen } from "@/features/roles/components/RoleDetailScreen";

export const metadata: Metadata = {
    title: "Role details",
};

/** One role's details, on both portals (spec 0007 AC-11). */
export default async function RoleDetailPage(
    props: PageProps<"/roles/[roleId]">,
) {
    const { roleId } = await props.params;
    return <RoleDetailScreen roleId={roleId} />;
}
