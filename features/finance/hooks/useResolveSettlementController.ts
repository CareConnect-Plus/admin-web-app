"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import { notify } from "@/lib/notify";

export const RESOLUTION_NOTE_MAX = 500;

const schema = Yup.object({
    payBandId: Yup.string().nullable().required("Select a pay band"),
    note: Yup.string()
        .trim()
        .required("Enter a resolution note")
        .max(
            RESOLUTION_NOTE_MAX,
            `Keep the note to ${RESOLUTION_NOTE_MAX} characters or fewer`,
        ),
});

export type ResolveSettlementValues = {
    payBandId: string | null;
    note: string;
};

/**
 * Resolve settlement on a failed settlement: pick a pay band, explain the
 * fix, then retry. UI only: the retry resolves locally and calls `onResolved`.
 */
export function useResolveSettlementController(
    visitRef: string,
    onResolved: (payBandId: string) => void,
) {
    const formik = useFormik<ResolveSettlementValues>({
        initialValues: { payBandId: null, note: "" },
        validationSchema: schema,
        onSubmit: async values => {
            // STUB: becomes the retry settlement mutation.
            await new Promise(resolve => setTimeout(resolve, 600));
            notify.success(
                "Settlement retried",
                `${visitRef} was recalculated and credited to the carer's wallet.`,
            );
            onResolved(values.payBandId as string);
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
