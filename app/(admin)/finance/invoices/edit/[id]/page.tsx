import type { Metadata } from "next";

import { EditInvoiceScreen } from "@/features/finance/components/invoices/EditInvoiceScreen";

export const metadata: Metadata = {
    title: "Edit invoice",
};

/** Edit a draft invoice (spec 0010). */
export default async function EditInvoicePage(
    props: PageProps<"/finance/invoices/edit/[id]">,
) {
    const { id } = await props.params;
    return <EditInvoiceScreen id={decodeURIComponent(id)} />;
}
