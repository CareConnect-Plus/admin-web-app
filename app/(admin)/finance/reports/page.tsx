import type { Metadata } from "next";

import { FinancialReportsScreen } from "@/features/finance/components/reports/FinancialReportsScreen";

export const metadata: Metadata = {
    title: "Financial reports",
};

/** Revenue, earnings and collection reports (spec 0010). */
export default function FinancialReportsPage() {
    return <FinancialReportsScreen />;
}
