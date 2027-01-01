"use client";

import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import { TEXT_MAX } from "@/features/patients/hooks/useHealthRecordController";
import { useLinkPatientDeviceController } from "@/features/patients/hooks/useLinkPatientDeviceController";
import { DEVICE_TYPES, optionsOf } from "@/features/patients/patientLabels";
import type { DeviceInput } from "@/features/patients/types";

/** Link a biometric device to the patient. It closes once `onSave` is done. */
export function LinkPatientDeviceDialog({
    open,
    onOpenChange,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (input: DeviceInput) => Promise<void>;
}) {
    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title="Link device"
            description="Associate a supported BLE device with a single patient record."
        >
            <DeviceFields
                onSave={async input => {
                    await onSave(input);
                    onOpenChange(false);
                }}
            />
        </FormDialog>
    );
}

function DeviceFields({
    onSave,
}: {
    onSave: (input: DeviceInput) => Promise<void>;
}) {
    const { formik, filled } = useLinkPatientDeviceController({ onSave });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Link Device"
            blocked={filled ? null : FILL_FIRST}
        >
            <SelectField
                label="Device Type"
                placeholder="Select device type"
                options={optionsOf(DEVICE_TYPES)}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("deviceType")}
                meta={formik.getFieldMeta("deviceType")}
                helpers={formik.getFieldHelpers("deviceType")}
            />
            <TextField
                label="Device ID"
                placeholder="e.g., BPM-0231"
                autoComplete="off"
                maxLength={TEXT_MAX}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("deviceRef")}
                meta={formik.getFieldMeta("deviceRef")}
            />
            <TextField
                label="Inactivity Alert Threshold (hours)"
                placeholder="Enter inactivity alert threshold"
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("inactivityHours")}
                meta={formik.getFieldMeta("inactivityHours")}
            />
        </DialogForm>
    );
}
