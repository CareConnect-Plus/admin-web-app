import type { Metadata } from "next";

import { IncidentsScreen } from "@/features/clinical/components/incidents/IncidentsScreen";

export const metadata: Metadata = {
    title: "Incident logs",
};

/** Incidents raised during visits (spec 0011). */
export default function IncidentsScreenPage() {
    return <IncidentsScreen />;
}
