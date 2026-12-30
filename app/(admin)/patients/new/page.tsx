import type { Metadata } from "next";

import { PatientFormScreen } from "@/features/patients/components/form/PatientFormScreen";

export const metadata: Metadata = {
    title: "Add patient",
};

/** Add a patient (spec 0031). */
export default function NewPatientPage() {
    return <PatientFormScreen />;
}
