import type { Metadata } from "next";

import { PayBandDetailScreen } from "@/features/finance/components/pay-bands/PayBandDetailScreen";

export const metadata: Metadata = {
    title: "Pay band detail",
};

/** One pay band (spec 0010). */
export default async function PayBandDetailPage(
    props: PageProps<"/finance/pay-bands/[id]">,
) {
    const { id } = await props.params;
    return <PayBandDetailScreen id={decodeURIComponent(id)} />;
}
