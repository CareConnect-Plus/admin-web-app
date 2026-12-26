"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    DeductionRule,
    DeductionSet,
} from "@/features/finance/stubs/deductions";

export type DeductionEntryValues = { name: string; percent: string };

export type DeductionFormValues = {
    staffType: string | null;
    effectiveDate: string | null;
    entries: DeductionEntryValues[];
};

/** What a saved set changes; the caller merges it into its record. */
export type DeductionChanges = Pick<
    DeductionSet,
    "staffType" | "effectiveFrom" | "rules"
>;

export const DEDUCTION_NAME_MAX = 40;
export const EMPTY_ENTRY: DeductionEntryValues = { name: "", percent: "" };

/** "12", "12.5" or "12%". */
const PERCENT = /^\d{1,3}(\.\d{1,2})?%?$/;
export const toPercent = (text: string | undefined) => {
    // Yup hands the total check raw entries, so a value can be missing.
    const value = (text ?? "").trim();
    return PERCENT.test(value) ? Number(value.replace("%", "")) : 0;
};

/** The total of every entry's percent, for "Total rates: 15% / 100%". */
export const totalPercent = (entries: readonly DeductionEntryValues[]) =>
    Math.round(
        entries.reduce((sum, e) => sum + toPercent(e.percent), 0) * 100,
    ) / 100;

/** The entries as rules, for the preview. */
export const toRules = (
    entries: readonly DeductionEntryValues[],
): DeductionRule[] =>
    entries.map(e => ({
        name: (e.name ?? "").trim(),
        percent: toPercent(e.percent),
    }));

const schema = Yup.object({
    staffType: Yup.string().nullable().required("Select a staff type"),
    effectiveDate: Yup.string()
        .nullable()
        .required("Select the effective date"),
    entries: Yup.array()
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
                    .test("positive", "Enter more than 0%", value =>
                        value && PERCENT.test(value)
                            ? toPercent(value) > 0
                            : true,
                    ),
            }),
        )
        .min(1, "Add at least one deductible")
        .test("total", "", function check(entries) {
            const total = totalPercent(
                (entries ?? []) as DeductionEntryValues[],
            );
            return total <= 100
                ? true
                : this.createError({
                      message: `Total rates are ${total}%. Reduce deductions to 100% or less.`,
                  });
        }),
});

const toValues = (set?: DeductionSet | null): DeductionFormValues => ({
    staffType: set?.staffType ?? null,
    effectiveDate: set ? set.effectiveFrom.slice(0, 10) : null,
    entries: set
        ? set.rules.map(rule => ({
              name: rule.name,
              percent: `${rule.percent}%`,
          }))
        : [EMPTY_ENTRY],
});

/**
 * Add Deduction and Edit Deduction: the staff type, when the set takes
 * effect, and the deductibles in the order they apply. Pass the set to edit,
 * or nothing to add one.
 */
export function useDeductionFormController({
    set,
    onSave,
}: {
    set?: DeductionSet | null;
    onSave: (changes: DeductionChanges) => Promise<void>;
}) {
    const formik = useFormik<DeductionFormValues>({
        initialValues: toValues(set),
        validationSchema: schema,
        onSubmit: values =>
            onSave({
                staffType: values.staffType as string,
                effectiveFrom: `${values.effectiveDate}T00:00:00+01:00`,
                rules: toRules(values.entries),
            }),
    });

    return { formik, isLoading: formik.isSubmitting };
}
