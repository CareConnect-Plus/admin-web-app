import type { Metadata } from "next";

import { DirectDebitScreen } from "@/features/finance/components/direct-debit/DirectDebitScreen";

export const metadata: Metadata = {
    title: "Direct debit",
};

/** Direct debit mandates and collection runs (spec 0010). */
export default function DirectDebitPage() {
    return <DirectDebitScreen />;
}
