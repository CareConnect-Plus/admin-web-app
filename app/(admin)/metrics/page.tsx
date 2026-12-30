import type { Metadata } from "next";

import { OperationalMetricsScreen } from "@/features/metrics/components/OperationalMetricsScreen";

export const metadata: Metadata = {
    title: "Operational Metrics",
};

/** Cross tenant Operational Metrics, on the platform portal (spec 0023). */
export default function OperationalMetricsPage() {
    return <OperationalMetricsScreen />;
}
