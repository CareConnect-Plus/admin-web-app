import type { Metadata } from "next";

import { RenewalsScreen } from "@/features/renewals/components/RenewalsScreen";

export const metadata: Metadata = {
    title: "Subscription Renewals",
};

/** Subscription Renewal & Expiry Management, on the platform portal (spec 0021). */
export default function RenewalsPage() {
    return <RenewalsScreen />;
}
