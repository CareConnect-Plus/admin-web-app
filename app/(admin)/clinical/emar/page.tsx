import type { Metadata } from "next";

import { EmarScreen } from "@/features/clinical/components/emar/EmarScreen";

export const metadata: Metadata = {
    title: "eMAR / Medication",
};

/** Medication administration and interaction flags (spec 0011). */
export default function EmarScreenPage() {
    return <EmarScreen />;
}
