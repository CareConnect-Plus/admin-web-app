"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type PayoutConfigValues = {
    frequency: string | null;
    day: string | null;
    effectiveFrom: string | null;
};

export type PayoutConfigInput = {
    frequency: string;
    day: string;
    effectiveFrom: string;
};

const schema = Yup.object({
    frequency: Yup.string().nullable().required("Choose how often payouts run"),
    day: Yup.string().nullable().required("Choose the payout day"),
    effectiveFrom: Yup.string()
        .nullable()
        .required("Choose the date this schedule starts"),
});

/**
 * Set up or edit the payout schedule: frequency, day and the date it starts.
 * `onSave` runs the (stubbed) request; reject to keep the dialog open.
 */
export function usePayoutConfigController({
    initialValues,
    onSave,
}: {
    initialValues: PayoutConfigValues;
    onSave: (input: PayoutConfigInput) => Promise<void>;
}) {
    const formik = useFormik<PayoutConfigValues>({
        initialValues,
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: values => {
            if (!values.frequency || !values.day || !values.effectiveFrom)
                return;
            return onSave({
                frequency: values.frequency,
                day: values.day,
                effectiveFrom: values.effectiveFrom,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
