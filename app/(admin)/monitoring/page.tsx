import type { Metadata } from "next";

import { PlatformHealthScreen } from "@/features/monitoring/components/PlatformHealthScreen";

export const metadata: Metadata = {
    title: "Platform Monitoring",
};

/** Platform Health, on the platform portal (spec 0024). */
export default function PlatformMonitoringPage() {
    return <PlatformHealthScreen />;
}
