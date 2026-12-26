"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { STATUS_DETAILS_MAX } from "@/features/staff/stubs/catalog";

export type StaffStatusValues = {
    reason: string | null;
    details: string;
    effectiveDate: string | null;
    notify: boolean;
};

export type StaffStatusInput = {
    reason: string;
    details: string;
    effectiveDate: string;
    notify: boolean;
};

const schema = Yup.object({
    reason: Yup.string().nullable().required("Choose a reason"),
    details: Yup.string()
        .trim()
        .max(
            STATUS_DETAILS_MAX,
            `Use ${STATUS_DETAILS_MAX} characters or fewer`,
        ),
    effectiveDate: Yup.string()
        .nullable()
        .required("Choose the date this takes effect"),
    notify: Yup.boolean(),
});

/**
 * Suspend or deactivate a staff member: a reason, optional details, the
 * effective date and whether to tell them (ASSUMED rules, spec 0012).
 * `onSave` runs the (stubbed) request; reject to keep the dialog open.
 */
export function useStaffStatusController({
    today,
    onSave,
}: {
    /** YYYY-MM-DD, the default effective date. */
    today: string;
    onSave: (input: StaffStatusInput) => Promise<void>;
}) {
    const formik = useFormik<StaffStatusValues>({
        initialValues: {
            reason: null,
            details: "",
            effectiveDate: today,
            notify: false,
        },
        validationSchema: schema,
        onSubmit: values => {
            if (!values.reason || !values.effectiveDate) return;
            return onSave({
                reason: values.reason,
                details: values.details.trim(),
                effectiveDate: values.effectiveDate,
                notify: values.notify,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
