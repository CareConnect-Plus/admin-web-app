import type { Metadata } from "next";

import { SettlementDetailScreen } from "@/features/finance/components/settlements/SettlementDetailScreen";

export const metadata: Metadata = {
    title: "Earnings settlement detail",
};

/** One earnings settlement (spec 0010). */
export default async function SettlementDetailPage(
    props: PageProps<"/finance/settlements/[visitRef]">,
) {
    const { visitRef } = await props.params;
    return <SettlementDetailScreen visitRef={decodeURIComponent(visitRef)} />;
}
