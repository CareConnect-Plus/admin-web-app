import type { Metadata } from "next";

import { ReviewDetailScreen } from "@/features/clinical/components/reviews/ReviewDetailScreen";

export const metadata: Metadata = {
    title: "Clinical review detail",
};

/** One patient's review schedule (spec 0011). */
export default async function ReviewDetailScreenPage(
    props: PageProps<"/clinical/reviews/[id]">,
) {
    const { id } = await props.params;
    return <ReviewDetailScreen id={decodeURIComponent(id)} />;
}
