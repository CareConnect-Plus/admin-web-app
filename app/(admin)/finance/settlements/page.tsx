import type { Metadata } from "next";

import { SettlementsScreen } from "@/features/finance/components/settlements/SettlementsScreen";

export const metadata: Metadata = {
    title: "Earnings settlement",
};

/** Earnings Settlements Ledger (spec 0010). */
export default function SettlementsPage() {
    return <SettlementsScreen />;
}
