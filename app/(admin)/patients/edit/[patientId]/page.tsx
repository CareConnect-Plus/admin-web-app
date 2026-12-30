import type { Metadata } from "next";

import { EditPatientScreen } from "@/features/patients/components/form/PatientFormScreen";

export const metadata: Metadata = {
    title: "Edit patient",
};

/** Edit a patient's record (spec 0031). */
export default async function EditPatientPage(
    props: PageProps<"/patients/edit/[patientId]">,
) {
    const { patientId } = await props.params;
    return <EditPatientScreen patientId={decodeURIComponent(patientId)} />;
}
