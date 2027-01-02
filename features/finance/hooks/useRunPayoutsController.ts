"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { dayFromToday } from "@/features/finance/lib/days";
import type { SaveResult } from "@/lib/saving";

/** Run payouts: the last day to pay, yesterday at first and never later. */
export function useRunPayoutsController({
    onRun,
}: {
    onRun: (periodEnd: string) => Promise<SaveResult | "lost">;
}) {
    return useFormik<{ periodEnd: string | null }>({
        initialValues: { periodEnd: dayFromToday(-1) },
        validationSchema: Yup.object({
            periodEnd: Yup.string()
                .nullable()
                .required("Choose an end date")
                .test(
                    "yesterday or earlier",
                    "Choose yesterday or an earlier day",
                    value => !value || value <= dayFromToday(-1),
                ),
        }),
        onSubmit: async ({ periodEnd }, helpers) => {
            if (!periodEnd) return;
            const result = await onRun(periodEnd);
            if (typeof result === "object")
                helpers.setFieldError("periodEnd", result.refused);
        },
    });
}
