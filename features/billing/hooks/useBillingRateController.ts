"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import type { RateSaveResult } from "@/features/billing/hooks/useRateActions";
import { FEES, overTwelveMonths, PAST_DATE } from "@/features/billing/rates";
import type { PlanRate, RateInput } from "@/features/billing/types";
import { formatPrice, toIsoDate } from "@/lib/format";
import { notify } from "@/lib/notify";

export type MoneyField = (typeof FEES)[number]["key"];

export type BillingRateValues = Record<MoneyField, string> & {
    planId: string | null;
    effectiveDate: string | null;
};

/** Naira with an optional sign, thousands commas and kobo: 2500, ₦2,500.50. */
const AMOUNT = /^₦?\s*(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/;
const toAmount = (text: string) => Number(text.replace(/[₦,\s]/g, ""));
/** What was typed as a number, or null when it is empty or wrong. */
const readAmount = (text: string) =>
    AMOUNT.test(text.trim()) ? toAmount(text) : null;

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
            PAST_DATE,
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
    /** `onRead` takes the current rate of each fresh read. */
    onSave: (
        planId: string,
        input: RateInput,
        onRead: (current: PlanRate | null) => void,
    ) => Promise<RateSaveResult>;
}) {
    // Someone else's newer rate, found while saving.
    const [newest, setNewest] = React.useState<PlanRate | null>(null);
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
            const result = await onSave(
                values.planId,
                {
                    monthlyFee: toAmount(values.monthlyFee),
                    annualFee: toAmount(values.annualFee),
                    overagePerPatient: toAmount(values.overagePerPatient),
                    overagePerCarer: toAmount(values.overagePerCarer),
                    effectiveDate: values.effectiveDate,
                },
                setNewest,
            );
            if (result === "saved" || result === "reloaded") {
                helpers.resetForm();
                setNewest(null);
            }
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
                const typed = readAmount(event.target.value);
                if (typed !== null) {
                    void formik.setFieldValue(name, formatPrice(typed));
                }
                field.onBlur(event);
            },
        };
    };

    const reset = () => {
        formik.resetForm();
        setNewest(null);
    };

    const { values } = formik;
    const compareWith = newest ?? current;
    // An update needs a new price: the date alone is no change. An empty or
    // wrong box counts as one, so that its error can show.
    const changed =
        current && compareWith
            ? FEES.some(({ key }) => {
                  const typed = readAmount(values[key]);
                  return typed === null || typed !== compareWith[key];
              })
            : formik.dirty;

    const monthly = readAmount(values.monthlyFee);
    const annual = readAmount(values.annualFee);
    const year =
        monthly !== null && annual !== null
            ? overTwelveMonths(monthly, annual)
            : null;
    const annualHint =
        year === null
            ? undefined
            : `This is more than 12 monthly fees (${formatPrice(year)}).`;

    return {
        formik,
        moneyProps,
        reset,
        changed,
        annualHint,
        isLoading: formik.isSubmitting,
    };
}
