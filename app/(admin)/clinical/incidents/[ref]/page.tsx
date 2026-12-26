import type { Metadata } from "next";

import { IncidentDetailScreen } from "@/features/clinical/components/incidents/IncidentDetailScreen";

export const metadata: Metadata = {
    title: "Incident detail",
};

/** One incident and its sign off (spec 0011). */
export default async function IncidentDetailScreenPage(
    props: PageProps<"/clinical/incidents/[ref]">,
) {
    const { ref } = await props.params;
    return <IncidentDetailScreen incidentRef={decodeURIComponent(ref)} />;
}
