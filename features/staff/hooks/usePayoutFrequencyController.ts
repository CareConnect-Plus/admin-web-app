"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import type { PayoutFrequency } from "@/features/staff/types";
import type { SaveResult } from "@/lib/saving";

/** How often a carer is paid (spec 0012 AC-22). */
export function usePayoutFrequencyController({
    opened,
    onSave,
}: {
    /** The frequency when the form opened. */
    opened: PayoutFrequency | null;
    onSave: (frequency: PayoutFrequency) => Promise<SaveResult>;
}) {
    const [refused, setRefused] = React.useState<string | null>(null);
    const formik = useFormik<{ frequency: PayoutFrequency | null }>({
        initialValues: { frequency: opened },
        validationSchema: Yup.object({
            frequency: Yup.string()
                .nullable()
                .required("Choose how often payouts run"),
        }),
        onSubmit: async ({ frequency }) => {
            if (!frequency) return;
            setRefused(null);
            const result = await onSave(frequency);
            if (typeof result === "object") setRefused(result.refused);
        },
    });
    return {
        formik,
        refused,
        changed: formik.values.frequency !== opened,
    };
}
