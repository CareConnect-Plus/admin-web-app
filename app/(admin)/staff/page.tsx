import type { Metadata } from "next";

import { StaffScreen } from "@/features/staff/components/list/StaffScreen";

export const metadata: Metadata = {
    title: "Staff",
};

/** The organisation's staff (spec 0012). */
export default function StaffPage() {
    return <StaffScreen />;
}
