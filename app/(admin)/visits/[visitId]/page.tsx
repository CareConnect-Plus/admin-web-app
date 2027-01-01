import type { Metadata } from "next";

import { VisitDetailScreen } from "@/features/visits/components/detail/VisitDetailScreen";

export const metadata: Metadata = {
    title: "Visit detail",
};

/** One visit's record (spec 0017). */
export default async function VisitDetailPage(
    props: PageProps<"/visits/[visitId]">,
) {
    const { visitId } = await props.params;
    return <VisitDetailScreen visitId={decodeURIComponent(visitId)} />;
}
