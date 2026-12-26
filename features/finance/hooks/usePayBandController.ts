"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { PayBand } from "@/features/finance/stubs/payBands";

export type PayBandValues = {
    name: string;
    hourlyRate: string;
    staffTypes: string[];
};

/** What a saved band changes: the caller merges it into its record. */
export type PayBandChanges = Pick<
    PayBand,
    "name" | "hourlyRate" | "staffTypes"
>;

export const PAY_BAND_NAME_MAX = 60;

/** Digits with optional thousands commas and kobo: 2500, 2,500.00. */
const AMOUNT = /^\d{1,3}(,?\d{3})*(\.\d{1,2})?$/;
const toAmount = (text: string) => Number(text.replace(/,/g, ""));

const schema = Yup.object({
    name: Yup.string()
        .trim()
        .required("Enter a pay band name")
        .max(PAY_BAND_NAME_MAX, `Use ${PAY_BAND_NAME_MAX} characters or fewer`),
    hourlyRate: Yup.string()
        .trim()
        .required("Enter the hourly rate")
        .test(
            "amount",
            "Enter an amount, such as 2500 or 2,500.00",
            value => !value || AMOUNT.test(value),
        )
        .test("positive", "Enter an amount above 0", value =>
            value && AMOUNT.test(value) ? toAmount(value) > 0 : true,
        ),
    staffTypes: Yup.array()
        .of(Yup.string())
        .min(1, "Choose at least one staff type"),
});

const toValues = (band?: PayBand | null): PayBandValues => ({
    name: band?.name ?? "",
    hourlyRate: band ? band.hourlyRate.toLocaleString("en-NG") : "",
    staffTypes: band ? [...band.staffTypes] : [],
});

/**
 * Add Pay Band and Edit Pay Band: name, hourly rate and staff types. Pass
 * the band to edit, or nothing to add one. `onSave` runs the (stubbed)
 * request; reject to keep the dialog open.
 */
export function usePayBandController({
    band,
    onSave,
}: {
    band?: PayBand | null;
    onSave: (changes: PayBandChanges) => Promise<void>;
}) {
    const formik = useFormik<PayBandValues>({
        initialValues: toValues(band),
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values =>
            onSave({
                name: values.name.trim(),
                hourlyRate: toAmount(values.hourlyRate.trim()),
                staffTypes: values.staffTypes,
            }),
    });

    return { formik, isLoading: formik.isSubmitting };
}
