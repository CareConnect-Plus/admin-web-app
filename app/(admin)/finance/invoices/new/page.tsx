import type { Metadata } from "next";

import { CreateInvoiceScreen } from "@/features/finance/components/invoices/CreateInvoiceScreen";

export const metadata: Metadata = {
    title: "Generate invoice",
};

/** Generate a patient invoice (spec 0010). */
export default function CreateInvoicePage() {
    return <CreateInvoiceScreen />;
}
