import type { Metadata } from "next";
import { Suspense } from "react";

import {
    BillingRateDetailFallback,
    BillingRateDetailScreen,
} from "@/features/billing/components/BillingRateDetailScreen";

export const metadata: Metadata = {
    title: "Billing rate detail",
};

/** One plan's billing rate and its history (spec 0025). */
export default async function BillingRateDetailPage(
    props: PageProps<"/billing/[planId]">,
) {
    const { planId } = await props.params;
    return (
        <Suspense fallback={<BillingRateDetailFallback />}>
            <BillingRateDetailScreen planId={decodeURIComponent(planId)} />
        </Suspense>
    );
}
