"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SaveResult } from "@/features/clinical/lib/saving";
import {
    BREACH_SCORE,
    DATA_GAP_HOURS,
    isWholeWithin,
} from "@/features/clinical/rules";
import type {
    ClinicalThresholds,
    ThresholdInput,
} from "@/features/clinical/types";

/** The two numbers that decide every patient's EWS status (spec 0011 AC-16). */
export function useThresholdsController({
    opened,
    onSave,
}: {
    /** The thresholds as they were when the form opened. */
    opened: ClinicalThresholds;
    onSave: (input: ThresholdInput) => Promise<SaveResult>;
}) {
    const initialValues = {
        breachScore: String(opened.breachScore),
        dataGapHours: String(opened.dataGapHours),
    };
    const formik = useFormik({
        initialValues,
        enableReinitialize: true,
        validationSchema: Yup.object({
            breachScore: Yup.string()
                .trim()
                .required("Enter the breach score")
                .test(
                    "range",
                    `Enter a whole number from ${BREACH_SCORE.min} to ${BREACH_SCORE.max}`,
                    value => !value || isWholeWithin(value, BREACH_SCORE),
                ),
            dataGapHours: Yup.string()
                .trim()
                .required("Enter the data gap hours")
                .test(
                    "range",
                    `Enter a whole number of hours from ${DATA_GAP_HOURS.min} to ${DATA_GAP_HOURS.max}`,
                    value => !value || isWholeWithin(value, DATA_GAP_HOURS),
                ),
        }),
        onSubmit: async (values, helpers) => {
            const result = await onSave({
                breachScore: Number(values.breachScore),
                dataGapHours: Number(values.dataGapHours),
            });
            if (typeof result === "object")
                helpers.setFieldError(
                    /gap|hour/i.test(result.refused)
                        ? "dataGapHours"
                        : "breachScore",
                    result.refused,
                );
        },
    });
    const changed =
        formik.values.breachScore.trim() !== initialValues.breachScore ||
        formik.values.dataGapHours.trim() !== initialValues.dataGapHours;
    return { formik, changed };
}
