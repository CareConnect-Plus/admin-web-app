import type { Metadata } from "next";

import { NdprReportScreen } from "@/features/compliance/components/ndpr/NdprReportScreen";

export const metadata: Metadata = {
    title: "NDPR audit report",
};

/** NDPR report generation and its audit log (spec 0013). */
export default function NdprReportPage() {
    return <NdprReportScreen />;
}
