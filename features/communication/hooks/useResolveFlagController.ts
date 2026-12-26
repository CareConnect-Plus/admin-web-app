"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    REVIEW_NOTE_MAX,
    REVIEW_NOTE_MIN,
} from "@/features/communication/stubs/safeguarding";

export type ResolveFlagValues = { note: string };

/**
 * The review note that resolves a safeguarding flag (spec 0015). `onResolve`
 * runs the (stubbed) request; reject to keep the note.
 */
export function useResolveFlagController({
    onResolve,
}: {
    onResolve: (note: string) => Promise<void>;
}) {
    const formik = useFormik<ResolveFlagValues>({
        initialValues: { note: "" },
        validationSchema: Yup.object({
            note: Yup.string()
                .trim()
                .required("Enter a review note before resolving")
                .min(
                    REVIEW_NOTE_MIN,
                    `Write at least ${REVIEW_NOTE_MIN} characters`,
                )
                .max(
                    REVIEW_NOTE_MAX,
                    `Use ${REVIEW_NOTE_MAX} characters or fewer`,
                ),
        }),
        onSubmit: async values => {
            await onResolve(values.note.trim());
        },
    });

    return {
        formik,
        isLoading: formik.isSubmitting,
        /** The Figma greys Resolve Flag out until a note is written. */
        isEmpty: formik.values.note.trim() === "",
    };
}
