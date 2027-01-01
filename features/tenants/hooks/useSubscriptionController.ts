"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SubscriptionValues } from "@/features/tenants/safety";

/** Blank is allowed: the API then uses the plan's own limit. */
const limit = Yup.string()
    .trim()
    .test(
        "whole",
        "Enter a whole number, 1 or more",
        value => !value || (/^\d+$/.test(value) && Number(value) > 0),
    );

const schema = Yup.object({
    planCode: Yup.string().nullable().required("Choose a subscription plan"),
    visitHoursCap: limit,
    maxPatients: limit,
    startDate: Yup.string().nullable().required("Choose the start date"),
    renewalDate: Yup.string()
        .nullable()
        .required("Choose the renewal date")
        .test(
            "after-start",
            "Choose a date after the start date",
            (value, { parent }) =>
                !value || !parent.startDate || value > parent.startDate,
        ),
});

/**
 * Subscription Configuration for one tenant: its plan, limits, dates and
 * features. `initial` is the version the form opened with. It may change once,
 * from blank, when that version has loaded. Resolving from `onSave` without
 * saving keeps the edits, and so does rejecting.
 */
export function useSubscriptionController({
    initial,
    onSave,
}: {
    initial: SubscriptionValues;
    onSave: (values: SubscriptionValues) => Promise<void>;
}) {
    const formik = useFormik<SubscriptionValues>({
        initialValues: initial,
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: onSave,
    });
    const { values } = formik;

    /**
     * Another plan starts from its own limits. The first one brings back what
     * the form opened with.
     */
    const choosePlan = (planCode: string | null) => {
        void formik.setValues(
            planCode === initial.planCode
                ? {
                      ...values,
                      planCode,
                      visitHoursCap: initial.visitHoursCap,
                      maxPatients: initial.maxPatients,
                      disabledFeatures: initial.disabledFeatures,
                  }
                : { ...values, planCode, visitHoursCap: "", maxPatients: "" },
        );
    };

    const setFeature = (key: string, enabled: boolean) => {
        const others = values.disabledFeatures.filter(f => f !== key);
        void formik.setFieldValue(
            "disabledFeatures",
            enabled ? others : [...others, key],
        );
    };

    // Order does not matter, so switching a feature off and on is no change.
    const sorted = (keys: string[]) => [...keys].sort().join();
    const dirty =
        sorted(values.disabledFeatures) !== sorted(initial.disabledFeatures) ||
        (
            [
                "planCode",
                "visitHoursCap",
                "maxPatients",
                "startDate",
                "renewalDate",
            ] as const
        ).some(name => values[name] !== initial[name]);

    return {
        formik,
        choosePlan,
        setFeature,
        dirty,
        isLoading: formik.isSubmitting,
    };
}
