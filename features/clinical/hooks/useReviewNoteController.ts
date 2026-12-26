"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    REVIEW_NOTE_MAX,
    REVIEW_NOTE_MIN,
} from "@/features/clinical/stubs/reviews";

export type ReviewNoteValues = { note: string; complete: boolean };

/**
 * The completion note card: a review note and "Mark as complete". A note is
 * always needed; completing needs at least REVIEW_NOTE_MIN characters
 * (ASSUMED). The form resets once `onSave` resolves.
 */
export function useReviewNoteController({
    onSave,
}: {
    onSave: (values: ReviewNoteValues) => Promise<void>;
}) {
    const formik = useFormik<ReviewNoteValues>({
        initialValues: { note: "", complete: false },
        validationSchema: Yup.object({
            note: Yup.string()
                .trim()
                .required("Enter a review note")
                .max(
                    REVIEW_NOTE_MAX,
                    `Use ${REVIEW_NOTE_MAX} characters or fewer`,
                )
                .when("complete", {
                    is: true,
                    then: s =>
                        s.min(
                            REVIEW_NOTE_MIN,
                            `Write at least ${REVIEW_NOTE_MIN} characters to complete the review`,
                        ),
                }),
            complete: Yup.boolean(),
        }),
        onSubmit: async (values, helpers) => {
            await onSave({
                note: values.note.trim(),
                complete: values.complete,
            });
            helpers.resetForm();
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
