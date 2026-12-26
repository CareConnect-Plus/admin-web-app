import type { Metadata } from "next";

import { EmarDetailScreen } from "@/features/clinical/components/emar/EmarDetailScreen";

export const metadata: Metadata = {
    title: "eMAR / Medication detail",
};

/** One scheduled dose (spec 0011). */
export default async function EmarDetailScreenPage(
    props: PageProps<"/clinical/emar/[id]">,
) {
    const { id } = await props.params;
    return <EmarDetailScreen id={decodeURIComponent(id)} />;
}
