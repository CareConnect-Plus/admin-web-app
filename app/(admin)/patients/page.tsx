import type { Metadata } from "next";

import { PatientsScreen } from "@/features/patients/components/PatientsScreen";

export const metadata: Metadata = {
    title: "Patient Management",
};

/** Patient Management (spec 0031). */
export default function PatientsPage() {
    return <PatientsScreen />;
}
