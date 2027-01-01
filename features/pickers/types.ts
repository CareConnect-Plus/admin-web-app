import type { Domain, Schema } from "@/lib/api/types";

/** One name in a dropdown. */
export type PickerOption = Domain<Schema<"Option">, "detail">;

export const PICKER_KINDS = [
    "patients",
    "carers",
    "supervisors",
    "admins",
    "staff-types",
    "pay-bands",
] as const;
export type PickerKind = (typeof PICKER_KINDS)[number];
