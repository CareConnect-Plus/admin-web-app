import type { Metadata } from "next";

import { SettlementDetailScreen } from "@/features/finance/components/settlements/SettlementDetailScreen";

export const metadata: Metadata = {
    title: "Earnings settlement detail",
};

/** What one visit pays (spec 0010). */
export default async function SettlementDetailPage(
    props: PageProps<"/finance/settlements/[visitId]">,
) {
    const { visitId } = await props.params;
    return <SettlementDetailScreen visitId={decodeURIComponent(visitId)} />;
}
