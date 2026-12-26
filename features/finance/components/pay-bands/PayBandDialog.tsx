"use client";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { Form } from "@/components/form/form";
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
    PAY_BAND_NAME_MAX,
    usePayBandController,
    type PayBandChanges,
} from "@/features/finance/hooks/usePayBandController";
import { STAFF_TYPES, type PayBand } from "@/features/finance/stubs/payBands";

const STAFF_TYPE_OPTIONS = STAFF_TYPES.map(type => ({
    value: type,
    label: type,
}));

/**
 * Add Pay Band, or Edit Pay Band when `band` is given. Closes itself once
 * `onSave` resolves.
 */
export function PayBandDialog({
    open,
    onOpenChange,
    band,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    band?: PayBand | null;
    onSave: (changes: PayBandChanges) => Promise<void>;
}) {
    const editing = Boolean(band);
    const { formik, isLoading } = usePayBandController({
        band,
        onSave: async changes => {
            await onSave(changes);
            onOpenChange(false);
        },
    });

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                onOpenChange(next);
                if (!next) formik.resetForm();
            }}
        >
            <DialogContent className="sm:max-w-[614px]">
                <DialogHeader>
                    <DialogTitle>
                        {editing ? "Edit Pay Band" : "Add Pay Band"}
                    </DialogTitle>
                    <DialogDescription>
                        {editing
                            ? "Update the pay band details, including the hourly rate and the staff types it applies to."
                            : "Set an hourly rate and choose the staff types this band applies to."}
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <TextField
                        label="Pay Band Name"
                        placeholder="Enter pay band name"
                        required
                        maxLength={PAY_BAND_NAME_MAX}
                        field={formik.getFieldProps("name")}
                        meta={formik.getFieldMeta("name")}
                    />
                    <TextField
                        label="Hourly Rate (NGN)"
                        placeholder="Enter hourly rate"
                        inputMode="decimal"
                        prefix="₦"
                        required
                        field={formik.getFieldProps("hourlyRate")}
                        meta={formik.getFieldMeta("hourlyRate")}
                    />
                    <CheckboxGroupField
                        label="Applicable Staff Types"
                        required
                        columns={2}
                        options={STAFF_TYPE_OPTIONS}
                        field={formik.getFieldProps("staffTypes")}
                        meta={formik.getFieldMeta("staffTypes")}
                        helpers={formik.getFieldHelpers("staffTypes")}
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
                            Save Pay Band
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
