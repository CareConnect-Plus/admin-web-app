import type { Metadata } from "next";

import { CarePlanFormScreen } from "@/features/patients/components/form/CarePlanFormScreen";

export const metadata: Metadata = {
    title: "Care plan",
};

/** Create or edit a patient's care plan (spec 0031). */
export default async function CarePlanPage(
    props: PageProps<"/patients/care-plan/[patientId]">,
) {
    const { patientId } = await props.params;
    return <CarePlanFormScreen patientId={decodeURIComponent(patientId)} />;
}
