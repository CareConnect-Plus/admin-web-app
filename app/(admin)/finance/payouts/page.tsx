import type { Metadata } from "next";

import { PayoutsScreen } from "@/features/finance/components/payouts/PayoutsScreen";

export const metadata: Metadata = {
    title: "Payouts",
};

/** Carer payouts (spec 0010). */
export default function PayoutsPage() {
    return <PayoutsScreen />;
}
