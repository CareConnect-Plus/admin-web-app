"use client";

import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    useLinkDeviceController,
    type LinkDeviceInput,
} from "@/features/clinical/hooks/useLinkDeviceController";
import {
    DEVICE_TYPES,
    type DeviceType,
} from "@/features/clinical/stubs/devices";

const TYPE_OPTIONS = (Object.keys(DEVICE_TYPES) as DeviceType[]).map(type => ({
    value: type,
    label: DEVICE_TYPES[type].label,
}));

/**
 * Link device: associate a supported BLE device with the selected patient.
 * Closes itself once `onSave` resolves.
 */
export function LinkDeviceDialog({
    open,
    onOpenChange,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (input: LinkDeviceInput) => Promise<void>;
}) {
    const { formik, isLoading } = useLinkDeviceController({
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
        },
    });
    const type = formik.values.type as DeviceType | null;

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                onOpenChange(next);
                if (!next) formik.resetForm();
            }}
        >
            <DialogContent className="sm:max-w-[400px]">
                <DialogHeader>
                    <DialogTitle>Link device</DialogTitle>
                    <DialogDescription>
                        Associate a supported BLE device with a single patient
                        record.
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <SelectField
                        label="Device Type"
                        placeholder="Select device type"
                        required
                        options={TYPE_OPTIONS}
                        field={formik.getFieldProps("type")}
                        meta={formik.getFieldMeta("type")}
                        helpers={formik.getFieldHelpers("type")}
                    />
                    <TextField
                        label="Device ID"
                        placeholder="Enter the device ID"
                        hint={
                            type
                                ? `Starts with ${DEVICE_TYPES[type].prefix}-, such as ${DEVICE_TYPES[type].prefix}-73042`
                                : undefined
                        }
                        required
                        autoComplete="off"
                        field={formik.getFieldProps("deviceId")}
                        meta={formik.getFieldMeta("deviceId")}
                    />
                    <TextField
                        label="Inactivity Alert Threshold"
                        placeholder="Enter inactivity alert threshold"
                        inputMode="numeric"
                        suffix="hours"
                        required
                        field={formik.getFieldProps("inactivityHours")}
                        meta={formik.getFieldMeta("inactivityHours")}
                    />
                    <DialogFooter className="grid grid-cols-2 pt-4 sm:grid">
                        <Button
                            variant="secondary"
                            disabled={isLoading}
                            onClick={() => {
                                onOpenChange(false);
                                formik.resetForm();
                            }}
                        >
                            Cancel
                        </Button>
                        <SubmitButton formik={formik} loading={isLoading}>
                            Link Device
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
