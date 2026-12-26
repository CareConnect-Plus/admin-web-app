"use client";

import { useFormik } from "formik";
import * as Yup from "yup";

import {
    DEVICE_TYPES,
    INACTIVITY_HOURS,
    deviceIdFits,
    normaliseDeviceId,
    type DeviceType,
} from "@/features/clinical/stubs/devices";

export type LinkDeviceValues = {
    type: string | null;
    deviceId: string;
    inactivityHours: string;
};

export type LinkDeviceInput = {
    type: DeviceType;
    deviceId: string;
    inactivityHours: number;
};

const isDeviceType = (value: unknown): value is DeviceType =>
    typeof value === "string" && value in DEVICE_TYPES;

/** "24", "24 hours" or "24hrs" all read as 24. */
export const toHours = (text: string) => Number.parseInt(text, 10);

export const hoursSchema = Yup.string()
    .trim()
    .required("Enter the inactivity alert threshold")
    .test(
        "hours",
        `Enter a whole number of hours from ${INACTIVITY_HOURS.min} to ${INACTIVITY_HOURS.max}`,
        value => {
            if (!value) return true;
            if (!/^\d+\s*(h|hr|hrs|hour|hours)?$/i.test(value)) return false;
            const hours = toHours(value);
            return (
                hours >= INACTIVITY_HOURS.min && hours <= INACTIVITY_HOURS.max
            );
        },
    );

const schema = Yup.object({
    type: Yup.string().nullable().required("Choose a device type"),
    deviceId: Yup.string()
        .trim()
        .required("Enter the device ID")
        .test(
            "supported",
            "This ID belongs to an unsupported device. Enter a different identifier.",
            function (value) {
                const { type } = this.parent as LinkDeviceValues;
                if (!value || !isDeviceType(type)) return true;
                return deviceIdFits(type, value);
            },
        ),
    inactivityHours: hoursSchema,
});

/**
 * Link device: type, ID and inactivity threshold. The ID must carry the
 * chosen type's prefix (ASSUMED until the device registry exists). `onSave`
 * runs the (stubbed) request; reject to keep the dialog open.
 */
export function useLinkDeviceController({
    onSave,
}: {
    onSave: (input: LinkDeviceInput) => Promise<void>;
}) {
    const formik = useFormik<LinkDeviceValues>({
        initialValues: { type: null, deviceId: "", inactivityHours: "" },
        validationSchema: schema,
        onSubmit: values => {
            if (!isDeviceType(values.type)) return;
            return onSave({
                type: values.type,
                deviceId: normaliseDeviceId(values.deviceId),
                inactivityHours: toHours(values.inactivityHours),
            });
        },
    });

    return { formik, isLoading: formik.isSubmitting };
}
