import type { Metadata } from "next";

import { OperationalScreen } from "@/features/reports/components/operational/OperationalScreen";

export const metadata: Metadata = {
    title: "Operational & care",
};

/** Visit, carer, outcome, missed visit and incident reports (spec 0014). */
export default function OperationalReportsPage() {
    return <OperationalScreen />;
}
