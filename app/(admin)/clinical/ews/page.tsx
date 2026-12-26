import type { Metadata } from "next";

import { EwsScreen } from "@/features/clinical/components/ews/EwsScreen";

export const metadata: Metadata = {
    title: "EWS/NEWS2",
};

/** Early warning scores across active patients (spec 0011). */
export default function EwsScreenPage() {
    return <EwsScreen />;
}
