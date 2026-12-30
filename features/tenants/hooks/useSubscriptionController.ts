"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SubscriptionInput, TenantRecord } from "@/features/tenants/types";

type SubscriptionValues = {
    visitHoursCap: string;
    maxPatients: string;
    startDate: string | null;
    renewalDate: string | null;
    /** Keys of the plan's features that are switched off. */
    disabledFeatures: string[];
};

const limit = (message: string) =>
    Yup.string()
        .trim()
        .required(message)
        .test(
            "whole",
            "Enter a whole number, 1 or more",
            value => !value || (/^\d+$/.test(value) && Number(value) > 0),
        );

const schema = Yup.object({
    visitHoursCap: limit("Enter the visit duration cap in hours"),
    maxPatients: limit("Enter the maximum active patients"),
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

const toText = (value: number | null) => (value === null ? "" : String(value));

/**
 * Subscription Configuration for one tenant: its own limits, dates and
 * features. `onSave` runs the (stubbed) request; reject to keep the edits.
 */
export function useSubscriptionController({
    record: { tenant, subscription },
    onSave,
}: {
    record: TenantRecord;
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
            if (!values.startDate || !values.renewalDate) return;
            await onSave({
                planCode: tenant.planCode ?? "",
                visitHoursCap: Number(values.visitHoursCap.trim()),
                maxPatients: Number(values.maxPatients.trim()),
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
