import type { Metadata } from "next";

import { LiveVisitMapScreen } from "@/features/visits/components/map/LiveVisitMapScreen";

export const metadata: Metadata = {
    title: "Live visit map",
};

/** The visits in progress on a map (spec 0017). */
export default function LiveVisitMapPage() {
    return <LiveVisitMapScreen />;
}
