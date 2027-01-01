import type { Metadata } from "next";

import { LiveVisitMapScreen } from "@/features/visits/components/map/LiveVisitMapScreen";
import { LIVE_MAP_TITLE } from "@/features/visits/visitLabels";

export const metadata: Metadata = {
    title: LIVE_MAP_TITLE,
};

/** The visits on site or checked out today, on a map (spec 0017). */
export default function LiveVisitMapPage() {
    return <LiveVisitMapScreen />;
}
