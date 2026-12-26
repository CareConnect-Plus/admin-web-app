import type { Metadata } from "next";

import { DeductionsScreen } from "@/features/finance/components/deductions/DeductionsScreen";

export const metadata: Metadata = {
    title: "Deductions",
};

/** Deductions per staff type (spec 0010). */
export default function DeductionsPage() {
    return <DeductionsScreen />;
}
