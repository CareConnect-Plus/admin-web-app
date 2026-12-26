import type { Metadata } from "next";

import { StaffTypeDetailScreen } from "@/features/staff/components/types/StaffTypeDetailScreen";

export const metadata: Metadata = {
    title: "Staff type detail",
};

/** One staff type (spec 0012). */
export default async function StaffTypeDetailPage(
    props: PageProps<"/staff/types/[id]">,
) {
    const { id } = await props.params;
    return <StaffTypeDetailScreen typeId={decodeURIComponent(id)} />;
}
