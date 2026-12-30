import type { Metadata } from "next";

import { SystemParametersScreen } from "@/features/settings/components/system-parameters/SystemParametersScreen";

export const metadata: Metadata = {
    title: "System Parameters",
};

/** System Parameter Configuration, on the platform portal (spec 0019). */
export default function SystemParametersPage() {
    return <SystemParametersScreen />;
}
