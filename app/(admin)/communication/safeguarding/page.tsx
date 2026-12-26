import type { Metadata } from "next";

import { SafeguardingScreen } from "@/features/communication/components/safeguarding/SafeguardingScreen";

export const metadata: Metadata = {
    title: "Safeguarding logs",
};

/** Safeguarding flags from incidents, messages and visit notes (spec 0015). */
export default function SafeguardingPage() {
    return <SafeguardingScreen />;
}
