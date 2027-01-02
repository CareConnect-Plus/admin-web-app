import type { Metadata } from "next";

import { InvoiceDetailScreen } from "@/features/finance/components/invoices/InvoiceDetailScreen";

export const metadata: Metadata = {
    title: "Invoice detail",
};

/** One invoice (spec 0010). */
export default async function InvoiceDetailPage(
    props: PageProps<"/finance/invoices/[id]">,
) {
    const { id } = await props.params;
    return <InvoiceDetailScreen id={decodeURIComponent(id)} />;
}
