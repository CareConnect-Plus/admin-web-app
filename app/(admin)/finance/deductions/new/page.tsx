import type { Metadata } from "next";

import { DeductionFormScreen } from "@/features/finance/components/deductions/DeductionFormScreen";

export const metadata: Metadata = {
    title: "Add deduction",
};

/** Add a staff type's deductions (spec 0010). */
export default function AddDeductionPage() {
    return <DeductionFormScreen />;
}
