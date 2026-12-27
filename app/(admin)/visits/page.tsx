import type { Metadata } from "next";

import { VisitsScreen } from "@/features/visits/components/list/VisitsScreen";

export const metadata: Metadata = {
    title: "Visits",
};

/** Visits Management (spec 0017). */
export default function VisitsPage() {
    return <VisitsScreen />;
}
