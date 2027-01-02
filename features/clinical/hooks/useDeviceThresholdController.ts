"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { SaveResult } from "@/features/clinical/lib/saving";
import { isWholeWithin } from "@/features/clinical/rules";
import { INACTIVITY } from "@/features/patients/hooks/useLinkPatientDeviceController";

/** A linked device's inactivity limit, in hours (spec 0011 AC-23). */
export function useDeviceThresholdController({
    opened,
    onSave,
}: {
    /** The limit as it was when the form opened. */
    opened: number;
    onSave: (hours: number) => Promise<SaveResult>;
}) {
    const initialValues = { hours: String(opened) };
    const formik = useFormik({
        initialValues,
        enableReinitialize: true,
        validationSchema: Yup.object({
            hours: Yup.string()
                .trim()
                .required("Enter the inactivity alert threshold")
                .test(
                    "hours",
                    // ASSUMED: the same range as when linking a device.
                    `Enter a whole number of hours from ${INACTIVITY.min} to ${INACTIVITY.max}`,
                    value => !value || isWholeWithin(value, INACTIVITY),
                ),
        }),
        onSubmit: async ({ hours }, helpers) => {
            const result = await onSave(Number(hours));
            if (typeof result === "object")
                helpers.setFieldError("hours", result.refused);
        },
    });
    return {
        formik,
        changed: formik.values.hours.trim() !== initialValues.hours,
    };
}
