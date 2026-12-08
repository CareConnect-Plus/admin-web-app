import type { Metadata } from "next";

import { RolesScreen } from "@/features/roles/components/RolesScreen";

export const metadata: Metadata = {
    title: "Roles & Permissions",
};

/** Role Management, on both portals (spec 0007). */
export default function RolesPage() {
    return <RolesScreen />;
}
