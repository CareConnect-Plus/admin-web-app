import type { Metadata } from "next";

import { InvoicesScreen } from "@/features/finance/components/invoices/InvoicesScreen";

export const metadata: Metadata = {
    title: "Invoices",
};

/** Patient invoices (spec 0010). */
export default function InvoicesPage() {
    return <InvoicesScreen />;
}
