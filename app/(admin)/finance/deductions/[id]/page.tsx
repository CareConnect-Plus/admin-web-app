import type { Metadata } from "next";

import { DeductionDetailScreen } from "@/features/finance/components/deductions/DeductionDetailScreen";

export const metadata: Metadata = {
    title: "Deduction details",
};

/** One staff type's deductions (spec 0010). */
export default async function DeductionDetailPage(
    props: PageProps<"/finance/deductions/[id]">,
) {
    const { id } = await props.params;
    return <DeductionDetailScreen id={decodeURIComponent(id)} />;
}
