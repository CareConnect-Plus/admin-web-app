import type { Metadata } from "next";

import { EwsDetailScreen } from "@/features/clinical/components/ews/EwsDetailScreen";

export const metadata: Metadata = {
    title: "EWS/NEWS2 detail",
};

/** One patient's early warning scores (spec 0011). */
export default async function EwsDetailScreenPage(
    props: PageProps<"/clinical/ews/[patientId]">,
) {
    const { patientId } = await props.params;
    return <EwsDetailScreen patientId={decodeURIComponent(patientId)} />;
}
