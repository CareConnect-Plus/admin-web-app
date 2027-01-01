"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import type { DeviceInput, DeviceType } from "@/features/patients/types";

/** Hours without a reading before a device counts as inactive (API docs). */
export const INACTIVITY = { min: 1, max: 720 };

export type DeviceValues = {
    deviceType: DeviceType | null;
    deviceRef: string;
    inactivityHours: string;
};

/** Link a biometric device. The server checks that the ID is free. */
export function useLinkPatientDeviceController({
    onSave,
}: {
    onSave: (input: DeviceInput) => Promise<void>;
}) {
    const formik = useFormik<DeviceValues>({
        initialValues: {
            deviceType: null,
            deviceRef: "",
            inactivityHours: "24",
        },
        validationSchema: Yup.object({
            deviceType: Yup.string()
                .nullable()
                .required("Choose a device type"),
            deviceRef: Yup.string().trim().required("Enter the device ID"),
            inactivityHours: Yup.string()
                .trim()
                .required("Enter the inactivity alert threshold")
                .test(
                    "hours",
                    `Enter a whole number of hours from ${INACTIVITY.min} to ${INACTIVITY.max}`,
                    value =>
                        !value ||
                        (/^\d+$/.test(value) &&
                            Number(value) >= INACTIVITY.min &&
                            Number(value) <= INACTIVITY.max),
                ),
        }),
        onSubmit: async ({ deviceType, deviceRef, inactivityHours }) => {
            if (!deviceType) return;
            await onSave({
                deviceType,
                deviceRef: deviceRef.trim(),
                inactivityHours: Number(inactivityHours),
            });
        },
    });
    const filled = Object.values(formik.values).every(value => value?.trim());
    return { formik, filled };
}
