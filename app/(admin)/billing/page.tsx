import type { Metadata } from "next";
import { Suspense } from "react";

import {
    BillingRatesFallback,
    BillingRatesScreen,
} from "@/features/billing/components/BillingRatesScreen";

export const metadata: Metadata = {
    title: "Billings",
};

/** Billing Rate Configuration, on the platform portal (spec 0025). */
export default function BillingPage() {
    return (
        <Suspense fallback={<BillingRatesFallback />}>
            <BillingRatesScreen />
        </Suspense>
    );
}
