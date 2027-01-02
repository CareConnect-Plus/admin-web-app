import type { DeductionDetail, Entry } from "@/features/finance/types";

/** Every value the form can change. */
const edited = ({
    deduction: { staffTypeId, effectiveDate, entries },
}: DeductionDetail) =>
    JSON.stringify([
        staffTypeId ?? null,
        effectiveDate ?? null,
        entries.map(({ name, percent }) => [name ?? null, percent ?? null]),
    ]);
export const sameDeduction = (a: DeductionDetail, b: DeductionDetail) =>
    edited(a) === edited(b);

/** "Platform fee (10%) · Withholding tax (5%)" */
export const entriesText = (entries: readonly Entry[]) =>
    entries
        .map(({ name, percent }) => `${name ?? ""} (${percent ?? "?"}%)`)
        .join(" · ") || "None";
