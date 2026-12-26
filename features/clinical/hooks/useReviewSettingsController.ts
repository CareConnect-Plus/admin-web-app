"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    isReviewCycle,
    overdueDaysSchema,
} from "@/features/clinical/hooks/useScheduleReviewController";
import type { ReviewCycle } from "@/features/clinical/stubs/reviews";

export type ReviewSettings = { cycle: ReviewCycle; overdueDays: number };

/** The schedule settings card: review cycle and overdue alert threshold. */
export function useReviewSettingsController({
    settings,
    onSave,
}: {
    settings: ReviewSettings;
    onSave: (settings: ReviewSettings) => Promise<void>;
}) {
    const formik = useFormik({
        initialValues: {
            cycle: settings.cycle as string | null,
            overdueDays: String(settings.overdueDays),
        },
        enableReinitialize: true,
        validationSchema: Yup.object({
            cycle: Yup.string().nullable().required("Choose a review cycle"),
            overdueDays: overdueDaysSchema,
        }),
        onSubmit: values => {
            if (!isReviewCycle(values.cycle)) return;
            return onSave({
                cycle: values.cycle,
                overdueDays: Number(values.overdueDays.trim()),
            });
        },
    });

    const changed =
        formik.values.cycle !== settings.cycle ||
        formik.values.overdueDays.trim() !== String(settings.overdueDays);

    return { formik, isLoading: formik.isSubmitting, changed };
}
