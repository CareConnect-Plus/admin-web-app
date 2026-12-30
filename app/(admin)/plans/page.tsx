import type { Metadata } from "next";
import { Suspense } from "react";

import {
    PlansScreen,
    PlansScreenFallback,
} from "@/features/plans/components/PlansScreen";

export const metadata: Metadata = {
    title: "Subscription Plans",
};

/** Subscription Plans Management, on the platform portal (spec 0022). */
export default function PlansPage() {
    return (
        <Suspense fallback={<PlansScreenFallback />}>
            <PlansScreen />
        </Suspense>
    );
}
