"use client";

import { notFound } from "next/navigation";

import { DeductionFormScreen } from "@/features/finance/components/deductions/DeductionFormScreen";
import { findDeductionSet } from "@/features/finance/stubs/deductions";

/** Edit Deduction: the form, filled from the set (spec 0010). */
export function EditDeductionScreen({ id }: { id: string }) {
    const set = findDeductionSet(id); // STUB: becomes the deduction query
    if (!set) notFound();
    return <DeductionFormScreen set={set} />;
}
