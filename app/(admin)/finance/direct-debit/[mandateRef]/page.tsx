import type { Metadata } from "next";

import { DirectDebitDetailScreen } from "@/features/finance/components/direct-debit/DirectDebitDetailScreen";

export const metadata: Metadata = {
    title: "Direct debit detail",
};

/** One direct debit mandate (spec 0010). */
export default async function DirectDebitDetailPage(
    props: PageProps<"/finance/direct-debit/[mandateRef]">,
) {
    const { mandateRef } = await props.params;
    return (
        <DirectDebitDetailScreen mandateRef={decodeURIComponent(mandateRef)} />
    );
}
