import type { Metadata } from "next";

import { PayBandsScreen } from "@/features/finance/components/pay-bands/PayBandsScreen";

export const metadata: Metadata = {
    title: "Pay bands",
};

/** Hourly pay bands (spec 0010). */
export default function PayBandsPage() {
    return <PayBandsScreen />;
}
