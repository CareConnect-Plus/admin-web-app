import type { Metadata } from "next";

import { CreateRoleScreen } from "@/features/roles/components/CreateRoleScreen";

export const metadata: Metadata = {
    title: "Create role",
};

/** Create a role, on both portals (spec 0007 AC-5). */
export default function CreateRolePage() {
    return <CreateRoleScreen />;
}
