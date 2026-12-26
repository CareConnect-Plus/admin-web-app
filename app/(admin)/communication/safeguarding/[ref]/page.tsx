import type { Metadata } from "next";

import { SafeguardingDetailScreen } from "@/features/communication/components/safeguarding/SafeguardingDetailScreen";

export const metadata: Metadata = {
    title: "Safeguarding detail",
};

/** One safeguarding flag and its sign off (spec 0015). */
export default async function SafeguardingDetailPage(
    props: PageProps<"/communication/safeguarding/[ref]">,
) {
    const { ref } = await props.params;
    return <SafeguardingDetailScreen flagRef={decodeURIComponent(ref)} />;
}
