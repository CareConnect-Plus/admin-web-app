"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    hoursSchema,
    toHours,
} from "@/features/clinical/hooks/useLinkDeviceController";

/**
 * A linked device's inactivity alert threshold, in hours. Saving with no
 * change is allowed and simply confirms the value.
 */
export function useDeviceThresholdController({
    hours,
    onSave,
}: {
    hours: number;
    onSave: (hours: number) => Promise<void>;
}) {
    const formik = useFormik({
        initialValues: { hours: String(hours) },
        enableReinitialize: true,
        validationSchema: Yup.object({ hours: hoursSchema }),
        onSubmit: values => onSave(toHours(values.hours)),
    });

    return {
        formik,
        isLoading: formik.isSubmitting,
        changed: formik.values.hours.trim() !== String(hours),
    };
}
