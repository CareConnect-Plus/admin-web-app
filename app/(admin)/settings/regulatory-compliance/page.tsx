import type { Metadata } from "next";

import { RegulatorySettingsScreen } from "@/features/settings/components/regulatory/RegulatorySettingsScreen";

export const metadata: Metadata = {
    title: "Regulatory & Compliance Settings",
};

/** Regulatory & Compliance settings, on the platform portal (spec 0018). */
export default function RegulatoryCompliancePage() {
    return <RegulatorySettingsScreen />;
}
