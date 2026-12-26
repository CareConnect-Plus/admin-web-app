import type { Metadata } from "next";

import { PayoutDetailScreen } from "@/features/finance/components/payouts/PayoutDetailScreen";

export const metadata: Metadata = {
    title: "Payout detail",
};

/** One carer payout (spec 0010). */
export default async function PayoutDetailPage(
    props: PageProps<"/finance/payouts/[payoutRef]">,
) {
    const { payoutRef } = await props.params;
    return <PayoutDetailScreen payoutRef={decodeURIComponent(payoutRef)} />;
}
