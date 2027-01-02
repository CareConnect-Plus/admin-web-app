"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { Plan, PlanInput } from "@/features/plans/types";
import { notify } from "@/lib/notify";
import type { SaveResult } from "@/lib/saving";

export type PlanValues = {
    name: string;
    visitHoursCap: string;
    maxCarers: string;
    maxPatients: string;
    features: string[];
};

export const PLAN_NAME_MAX = 60; // ASSUMED: the contract gives no limit

const WHOLE_NUMBER = /^\d+$/;

const limit = (message: string) =>
    Yup.string()
        .trim()
        .required(message)
        .test("whole", "Enter a whole number, 1 or more", value =>
            value ? WHOLE_NUMBER.test(value) && Number(value) > 0 : true,
        );

const schema = Yup.object({
    name: Yup.string()
        .trim()
        .required("Enter a plan name")
        .max(PLAN_NAME_MAX, `Use ${PLAN_NAME_MAX} characters or fewer`),
    visitHoursCap: limit("Enter the visit duration cap in hours"),
    maxCarers: limit("Enter the maximum active carers"),
    maxPatients: limit("Enter the maximum active patients"),
    features: Yup.array().of(Yup.string().defined()),
});

const toText = (value: number | null | undefined) =>
    value == null ? "" : String(value);

const toValues = (plan: Plan | null): PlanValues => ({
    name: plan?.name ?? "",
    visitHoursCap: toText(plan?.visitHoursCap),
    maxCarers: toText(plan?.maxCarers),
    maxPatients: toText(plan?.maxPatients),
    features: plan ? [...plan.features] : [],
});

/**
 * The box a refusal is about, from its words: the contract lists no codes for
 * plans. Null when it is about none of them.
 */
function refusedField(message: string): keyof PlanValues | null {
    if (/carer/i.test(message)) return "maxCarers";
    if (/patient/i.test(message)) return "maxPatients";
    if (/visit|hour/i.test(message)) return "visitHoursCap";
    return /name/i.test(message) ? "name" : null;
}

/**
 * Create Subscription Plan, or Edit when `plan` is given: name, limits and
 * features. What was typed stays unless `onSave` answers "saved".
 */
export function usePlanController({
    plan,
    onSave,
}: {
    plan: Plan | null;
    onSave: (input: PlanInput) => Promise<SaveResult>;
}) {
    const formik = useFormik<PlanValues>({
        initialValues: toValues(plan),
        enableReinitialize: true,
        validationSchema: schema,
        onSubmit: async (values, helpers) => {
            const result = await onSave({
                name: values.name.trim(),
                visitHoursCap: Number(values.visitHoursCap.trim()),
                maxCarers: Number(values.maxCarers.trim()),
                maxPatients: Number(values.maxPatients.trim()),
                features: values.features,
            });
            if (result === "saved") helpers.resetForm();
            if (typeof result !== "object") return;
            const field = refusedField(result.refused);
            if (field) helpers.setFieldError(field, result.refused);
            else notify.error(result.refused);
        },
    });

    /** Turns one feature on or off, keeping the order they were added in. */
    const setFeature = (key: string, included: boolean) => {
        const others = formik.values.features.filter(f => f !== key);
        void formik.setFieldValue(
            "features",
            included ? [...others, key] : others,
        );
    };

    // Order does not matter, so switching a feature off and on is no change.
    const featuresChanged =
        [...formik.values.features].sort().join() !==
        [...formik.initialValues.features].sort().join();
    const dirty =
        featuresChanged ||
        (["name", "visitHoursCap", "maxCarers", "maxPatients"] as const).some(
            name => formik.values[name] !== formik.initialValues[name],
        );

    return { formik, setFeature, dirty, isLoading: formik.isSubmitting };
}
