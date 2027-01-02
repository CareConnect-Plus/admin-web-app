"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { todayInLagos } from "@/features/finance/lib/days";
import { currentRate } from "@/features/finance/lib/payBands";
import {
    PAY_BAND_NAME_MAX,
    amountRule,
    amountText,
    parseAmount,
} from "@/features/finance/rules";
import type { PayBandDetail, PayBandInput } from "@/features/finance/types";
import type { SaveResult } from "@/lib/saving";

export type PayBandValues = {
    name: string;
    hourlyRate: string;
    effectiveDate: string | null;
    staffTypeIds: string[];
};

/** The field a server message is about. Its words are all we have to go on. */
const fieldOf = (message: string): keyof PayBandValues => {
    if (/rate|amount/i.test(message)) return "hourlyRate";
    if (/date|day/i.test(message)) return "effectiveDate";
    if (/staff/i.test(message)) return "staffTypeIds";
    return "name";
};

/**
 * Add Pay Band and Edit Pay Band (AC-24). Pass the band to edit, or nothing to
 * add one. The start day counts only for a new rate.
 */
export function usePayBandController({
    opened,
    onSave,
}: {
    /** The band as it was when the form opened. */
    opened?: PayBandDetail;
    onSave: (input: PayBandInput) => Promise<SaveResult>;
}) {
    const rateNow = opened ? currentRate(opened) : null;
    const isNewRate = (text: string | undefined) =>
        !opened || parseAmount(text) !== rateNow;

    const formik = useFormik<PayBandValues>({
        initialValues: {
            name: opened?.payBand.name ?? "",
            hourlyRate: amountText(rateNow),
            effectiveDate: todayInLagos(),
            staffTypeIds: opened?.payBand.staffTypes.map(({ id }) => id) ?? [],
        },
        validationSchema: Yup.object({
            name: Yup.string()
                .trim()
                .required("Enter a pay band name")
                .max(
                    PAY_BAND_NAME_MAX,
                    `Use ${PAY_BAND_NAME_MAX} characters or fewer`,
                ),
            hourlyRate: amountRule("Enter the hourly rate"),
            effectiveDate: Yup.string()
                .nullable()
                .when("hourlyRate", ([rate], schema) =>
                    isNewRate(rate)
                        ? schema
                              .required("Choose the day the rate starts")
                              .test(
                                  "today or later",
                                  "Choose today or a later date",
                                  value => !value || value >= todayInLagos(),
                              )
                        : schema,
                ),
            staffTypeIds: Yup.array()
                .of(Yup.string().required())
                .min(1, "Choose at least one staff type"),
        }),
        onSubmit: async (values, helpers) => {
            const hourlyRate = parseAmount(values.hourlyRate);
            if (hourlyRate === null) return;
            const result = await onSave({
                name: values.name.trim(),
                hourlyRate,
                staffTypeIds: values.staffTypeIds,
                // Left out with the same rate, so no new rate is started.
                ...(isNewRate(values.hourlyRate) && values.effectiveDate
                    ? { effectiveDate: values.effectiveDate }
                    : {}),
            });
            if (typeof result === "object")
                helpers.setFieldError(fieldOf(result.refused), result.refused);
        },
    });

    return {
        formik,
        /** The start day shows when adding, and when the rate changed. */
        newRate:
            !opened ||
            (parseAmount(formik.values.hourlyRate) !== null &&
                isNewRate(formik.values.hourlyRate)),
    };
}
