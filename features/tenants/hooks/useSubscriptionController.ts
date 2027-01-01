"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type {
    Subscription,
    SubscriptionInput,
    Tenant,
} from "@/features/tenants/types";

type SubscriptionValues = {
    visitHoursCap: string;
    maxPatients: string;
    startDate: string | null;
    renewalDate: string | null;
    /** Keys of the plan's features that are switched off. */
    disabledFeatures: string[];
};

/** Blank is allowed: the API then uses the plan's own limit. */
const limit = Yup.string()
    .trim()
    .test(
        "whole",
        "Enter a whole number, 1 or more",
        value => !value || (/^\d+$/.test(value) && Number(value) > 0),
    );

const schema = Yup.object({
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

/** The API may also leave a limit out. */
const toText = (value: number | null | undefined) =>
    value == null ? "" : String(value);
const toLimit = (text: string) => (text.trim() ? Number(text) : undefined);

/**
 * Subscription Configuration for one tenant: its own limits, dates and
 * features. Reject from `onSave` to keep the edits.
 */
export function useSubscriptionController({
    tenant,
    subscription,
    onSave,
}: {
    tenant: Tenant;
    subscription: Subscription;
    onSave: (input: SubscriptionInput) => Promise<void>;
}) {
    const formik = useFormik<SubscriptionValues>({
        initialValues: {
            visitHoursCap: toText(subscription.visitHoursCap),
            maxPatients: toText(subscription.maxPatients),
            startDate: tenant.startDate,
            renewalDate: tenant.renewalDate,
            disabledFeatures: subscription.features.flatMap(feature =>
                feature.key && feature.planIncludes && !feature.tenantEnabled
                    ? [feature.key]
                    : [],
            ),
        },
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: async values => {
            if (!tenant.planCode || !values.startDate || !values.renewalDate)
                return;
            await onSave({
                planCode: tenant.planCode,
                visitHoursCap: toLimit(values.visitHoursCap),
                maxPatients: toLimit(values.maxPatients),
                // Not on this form, so what is set stays.
                maxCarers: subscription.maxCarers ?? undefined,
                renewalMethod: tenant.renewalMethod ?? undefined,
                billingCycle: tenant.billingCycle ?? undefined,
                startDate: values.startDate,
                renewalDate: values.renewalDate,
                disabledFeatures: values.disabledFeatures,
            });
        },
    });
    const { values, initialValues } = formik;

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
        sorted(values.disabledFeatures) !==
            sorted(initialValues.disabledFeatures) ||
        (
            [
                "visitHoursCap",
                "maxPatients",
                "startDate",
                "renewalDate",
            ] as const
        ).some(name => values[name] !== initialValues[name]);

    return { formik, setFeature, dirty, isLoading: formik.isSubmitting };
}
