"use client";

import * as React from "react";
import { useFormik } from "formik";
import * as Yup from "yup";

import { ADMIN_STATUS_DETAILS_MAX } from "@/features/admins/rules";
import type { AdminStatusReason } from "@/features/admins/types";
import type { SaveResult } from "@/lib/saving";

export type AdminStatusValues = {
    reason: string | null;
    details: string;
    effectiveDate: string | null;
    notify: boolean;
};

const EMPTY: AdminStatusValues = {
    reason: null,
    details: "",
    effectiveDate: null,
    notify: false,
};

const schema = Yup.object({
    reason: Yup.string().nullable().required("Choose a reason"),
    details: Yup.string()
        .trim()
        .max(
            ADMIN_STATUS_DETAILS_MAX,
            `Use ${ADMIN_STATUS_DETAILS_MAX} characters or fewer`,
        ),
    effectiveDate: Yup.string()
        .nullable()
        .required("Choose the date this takes effect"),
    notify: Yup.boolean(),
});

/**
 * Suspend or deactivate an admin (spec 0028): a reason, optional details, the
 * effective date and whether to email them. What the API refuses shows in
 * `refused`, and the form stays as it was typed.
 */
export function useAdminStatusController({
    onSave,
}: {
    onSave: (input: AdminStatusReason) => Promise<SaveResult>;
}) {
    const [refused, setRefused] = React.useState<string | null>(null);
    const formik = useFormik<AdminStatusValues>({
        initialValues: EMPTY,
        validationSchema: schema,
        onReset: () => setRefused(null),
        onSubmit: async ({ reason, effectiveDate, ...values }) => {
            if (!reason || !effectiveDate) return;
            setRefused(null);
            const details = values.details.trim();
            const result = await onSave({
                reason,
                ...(details ? { details } : {}),
                effectiveDate,
                notifyAdmin: values.notify,
            });
            if (typeof result === "object") setRefused(result.refused);
        },
    });

    return { formik, refused, isLoading: formik.isSubmitting };
}
