import type { Metadata } from "next";

import { IncidentDetailScreen } from "@/features/clinical/components/incidents/IncidentDetailScreen";

export const metadata: Metadata = {
    title: "Incident detail",
};

/** One incident and its sign off (spec 0011). The API knows it by id. */
export default async function IncidentDetailScreenPage(
    props: PageProps<"/clinical/incidents/[id]">,
) {
    const { id } = await props.params;
    return <IncidentDetailScreen id={decodeURIComponent(id)} />;
}
