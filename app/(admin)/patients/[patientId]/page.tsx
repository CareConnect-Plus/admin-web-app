import type { Metadata } from "next";

import { PatientDetailScreen } from "@/features/patients/components/detail/PatientDetailScreen";

export const metadata: Metadata = {
    title: "Patient detail",
};

/** One patient's record (spec 0031). */
export default async function PatientPage(
    props: PageProps<"/patients/[patientId]">,
) {
    const { patientId } = await props.params;
    return <PatientDetailScreen patientId={decodeURIComponent(patientId)} />;
}
