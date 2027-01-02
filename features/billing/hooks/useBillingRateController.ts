"use client";

import type * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import type { RateSaveResult } from "@/features/billing/hooks/useRateActions";
import type { PlanRate, RateInput } from "@/features/billing/types";
import { formatPrice, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";

export const MONEY_FIELDS = [
    "monthlyFee",
    "annualFee",
    "overagePerPatient",
    "overagePerCarer",
] as const;

export type MoneyField = (typeof MONEY_FIELDS)[number];

export type BillingRateValues = Record<MoneyField, string> & {
    planId: string | null;
    effectiveDate: string | null;
};

/** Naira with an optional sign, thousands commas and kobo: 2500, ₦2,500.50. */
const AMOUNT = /^₦?\s*(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/;
const toAmount = (text: string) => Number(text.replace(/[₦,\s]/g, ""));

const amount = (message: string) =>
    Yup.string()
        .trim()
        .required(message)
        .test(
            "amount",
            "Enter an amount, such as 2500",
            value => !value || AMOUNT.test(value),
        );

const schema = Yup.object({
    planId: Yup.string().nullable().required("Choose a plan"),
    monthlyFee: amount("Enter the monthly fee"),
    annualFee: amount("Enter the annual fee"),
    overagePerPatient: amount("Enter the overage per patient"),
    overagePerCarer: amount("Enter the overage per carer"),
    effectiveDate: Yup.string()
        .nullable()
        .required("Choose the effective date")
        .test(
            "today",
            "Choose today or a later date",
            value => !value || value >= toIsoDate(new Date()),
        ),
});

const toText = (value: number | null | undefined) =>
    value == null ? "" : formatPrice(value);

/**
 * The box a refusal is about, from its words: the contract lists no codes for
 * it. Null when it is about none of them.
 */
function refusedField(message: string): keyof BillingRateValues | null {
    if (/patient/i.test(message)) return "overagePerPatient";
    if (/carer/i.test(message)) return "overagePerCarer";
    if (/annual/i.test(message)) return "annualFee";
    if (/monthly/i.test(message)) return "monthlyFee";
    return /date/i.test(message) ? "effectiveDate" : null;
}

/**
 * Configure Billing Rate, or Update Billing Rate when the plan has a
 * `current` rate to start from. The date always starts empty. What was typed
 * stays unless `onSave` answers "saved" or "reloaded".
 */
export function useBillingRateController({
    planId,
    current,
    onSave,
}: {
    /** The plan, when it is already known. */
    planId: string | null;
    current: PlanRate | null;
    onSave: (planId: string, input: RateInput) => Promise<RateSaveResult>;
}) {
    const formik = useFormik<BillingRateValues>({
        initialValues: {
            planId,
            monthlyFee: toText(current?.monthlyFee),
            annualFee: toText(current?.annualFee),
            overagePerPatient: toText(current?.overagePerPatient),
            overagePerCarer: toText(current?.overagePerCarer),
            effectiveDate: null,
        },
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            if (!values.planId || !values.effectiveDate) return;
            const result = await onSave(values.planId, {
                monthlyFee: toAmount(values.monthlyFee),
                annualFee: toAmount(values.annualFee),
                overagePerPatient: toAmount(values.overagePerPatient),
                overagePerCarer: toAmount(values.overagePerCarer),
                effectiveDate: values.effectiveDate,
            });
            if (result === "saved" || result === "reloaded")
                helpers.resetForm();
            if (typeof result !== "object") return;
            const field = refusedField(result.refused);
            if (field) helpers.setFieldError(field, result.refused);
            else notify.error(result.refused);
        },
    });

    /** Field props that tidy a typed amount to "₦450,000" on the way out. */
    const moneyProps = (name: MoneyField) => {
        const field = formik.getFieldProps(name);
        return {
            ...field,
            onBlur: (event: React.FocusEvent<HTMLInputElement>) => {
                const text = event.target.value.trim();
                if (AMOUNT.test(text)) {
                    void formik.setFieldValue(
                        name,
                        formatPrice(toAmount(text)),
                    );
                }
                field.onBlur(event);
            },
        };
    };

    return { formik, moneyProps, isLoading: formik.isSubmitting };
}
