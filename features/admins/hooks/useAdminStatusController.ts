"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

export type AdminStatusValues = {
    reason: string | null;
    details: string;
    effectiveDate: string | null;
    notify: boolean;
};

export type AdminStatusInput = AdminStatusValues & {
    reason: string;
    effectiveDate: string;
};

/** ASSUMED: the same limit as a staff suspension (spec 0012). */
export const ADMIN_STATUS_DETAILS_MAX = 500;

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
 * effective date and whether to tell them. `onSave` runs the (stubbed)
 * request; reject to keep the dialog open.
 */
export function useAdminStatusController({
    onSave,
}: {
    onSave: (input: AdminStatusInput) => Promise<void>;
}) {
    const formik = useFormik<AdminStatusValues>({
        initialValues: EMPTY,
        validationSchema: schema,
        onSubmit: ({ reason, details, effectiveDate, notify }) => {
            if (!reason || !effectiveDate) return;
            return onSave({
                reason,
                details: details.trim(),
                effectiveDate,
                notify,
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
