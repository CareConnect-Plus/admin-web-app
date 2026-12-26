import type { Metadata } from "next";

import { StaffDetailScreen } from "@/features/staff/components/detail/StaffDetailScreen";

export const metadata: Metadata = {
    title: "Staff detail",
};

/** One staff member's profile (spec 0012). */
export default async function StaffDetailPage(props: PageProps<"/staff/[id]">) {
    const { id } = await props.params;
    return <StaffDetailScreen staffId={decodeURIComponent(id)} />;
}
