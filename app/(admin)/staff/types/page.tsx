import type { Metadata } from "next";

import { StaffTypesScreen } from "@/features/staff/components/types/StaffTypesScreen";

export const metadata: Metadata = {
    title: "Staff types",
};

/** Staff types: pay bands and required competencies per role (spec 0012). */
export default function StaffTypesPage() {
    return <StaffTypesScreen />;
}
