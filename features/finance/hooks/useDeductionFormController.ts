"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { todayInLagos } from "@/features/finance/lib/days";
import { DEDUCTION_NAME_MAX, sumAmounts } from "@/features/finance/rules";
import type {
    DeductionDetail,
    DeductionInput,
    Entry,
} from "@/features/finance/types";
import type { SaveResult } from "@/lib/saving";

export type DeductionEntryValues = { name: string; percent: string };
export type DeductionFormValues = {
    staffTypeId: string | null;
    effectiveDate: string | null;
    entries: DeductionEntryValues[];
};

export const EMPTY_ENTRY: DeductionEntryValues = { name: "", percent: "" };

/** "12", "12.5" or "12%". */
const PERCENT = /^\d{1,3}(\.\d{1,2})?%?$/;
const toPercent = (text: string | undefined) => {
    // Yup hands the total check raw entries, so a value can be missing.
    const value = (text ?? "").trim();
    return PERCENT.test(value) ? Number(value.replace("%", "")) : 0;
};

/** The total of every entry's percent, for "Total rates: 15% / 100%". */
export const totalPercent = (entries: readonly DeductionEntryValues[]) =>
    sumAmounts(entries.map(({ percent }) => toPercent(percent)));
export const tooHighText = (total: number) =>
    `Total rates are ${total}%. Reduce deductions to 100% or less.`;

const entriesSchema = Yup.array()
    .of(
        Yup.object({
            name: Yup.string()
                .trim()
                .required("Enter the deductible name")
                .max(
                    DEDUCTION_NAME_MAX,
                    `Use ${DEDUCTION_NAME_MAX} characters or fewer`,
                ),
            percent: Yup.string()
                .trim()
                .required("Enter a percentage")
                .matches(PERCENT, "Enter a percentage, such as 12 or 12.5")
                .test(
                    "positive",
                    "Enter more than 0%",
                    value =>
                        !value || !PERCENT.test(value) || toPercent(value) > 0,
                ),
        }),
    )
    .min(1, "Add at least one deductible")
    .test("total", "", (entries, ctx) => {
        const total = totalPercent((entries ?? []) as DeductionEntryValues[]);
        return total <= 100 || ctx.createError({ message: tooHighText(total) });
    });

const toEntries = (entries: readonly DeductionEntryValues[]) =>
    entries.map(({ name, percent }) => ({
        name: name.trim(),
        percent: toPercent(percent),
    }));

/** The entries for the preview, or null while any of them is not valid. */
export const validEntries = (
    entries: readonly DeductionEntryValues[],
): Entry[] | null =>
    entriesSchema.isValidSync(entries) ? toEntries(entries) : null;

/** The field a server message is about. Its words are all we have to go on. */
const fieldOf = (message: string): keyof DeductionFormValues => {
    if (/date|day/i.test(message)) return "effectiveDate";
    if (/percent|entr|name|100/i.test(message)) return "entries";
    return "staffTypeId";
};

/**
 * Add Deduction and Edit Deduction (AC-25): the staff type, the day it starts
 * and the deductibles in order. Pass the set to edit, or nothing to add one.
 */
export function useDeductionFormController({
    opened,
    onSave,
}: {
    /** The set as it was when the form opened. */
    opened?: DeductionDetail;
    onSave: (input: DeductionInput) => Promise<SaveResult | "lost">;
}) {
    const saved = opened?.deduction;
    const savedDay = saved?.effectiveDate ?? null;
    return useFormik<DeductionFormValues>({
        initialValues: {
            staffTypeId: saved?.staffTypeId ?? null,
            effectiveDate: saved ? savedDay : todayInLagos(),
            entries: saved?.entries.length
                ? saved.entries.map(({ name, percent }) => ({
                      name: name ?? "",
                      percent: percent == null ? "" : `${percent}%`,
                  }))
                : [EMPTY_ENTRY],
        },
        validationSchema: Yup.object({
            staffTypeId: Yup.string()
                .nullable()
                .required("Select a staff type"),
            effectiveDate: Yup.string()
                .nullable()
                .required("Select the effective date")
                .test(
                    "today or later",
                    "Choose today or a later date", // ASSUMED:
                    value =>
                        !value ||
                        // An old date may stay as it is.
                        value === savedDay ||
                        value >= todayInLagos(),
                ),
            entries: entriesSchema,
        }),
        onSubmit: async (values, helpers) => {
            const { staffTypeId, effectiveDate } = values;
            if (!staffTypeId || !effectiveDate) return;
            const result = await onSave({
                staffTypeId,
                effectiveDate,
                entries: toEntries(values.entries),
            });
            if (typeof result === "object")
                helpers.setFieldError(fieldOf(result.refused), result.refused);
        },
    });
}
