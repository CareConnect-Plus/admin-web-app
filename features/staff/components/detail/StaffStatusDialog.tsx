"use client";

import { CheckboxField } from "@/components/form/checkbox-field";
import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextareaField } from "@/components/form/textarea-field";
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
    useStaffStatusController,
    type StaffStatusInput,
} from "@/features/staff/hooks/useStaffStatusController";
import {
    DEACTIVATION_REASONS,
    STATUS_DETAILS_MAX,
    SUSPENSION_REASONS,
} from "@/features/staff/stubs/catalog";
import { toIsoDate } from "@/lib/format";

const COPY = {
    suspend: {
        title: "Suspend Staff",
        description:
            "Temporarily suspend this staff member's access to new visit assignments. Their existing records will remain available.",
        reasonLabel: "Reason for Suspension",
        notify: "Notify staff member about this suspension",
        submit: "Suspend Staff",
        reasons: SUSPENSION_REASONS,
    },
    deactivate: {
        title: "Deactivate Staff",
        description:
            "Permanently deactivate this staff member's profile. They will no longer be eligible for visit assignments.",
        reasonLabel: "Reason for Deactivation",
        notify: "Notify staff member about this deactivation",
        submit: "Deactivate Staff",
        reasons: DEACTIVATION_REASONS,
    },
} as const;

/** Suspend Staff and Deactivate Staff (spec 0012). Closes once `onSave` resolves. */
export function StaffStatusDialog({
    action,
    open,
    onOpenChange,
    onSave,
}: {
    action: "suspend" | "deactivate";
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSave: (input: StaffStatusInput) => Promise<void>;
}) {
    const copy = COPY[action];
    const { formik, isLoading } = useStaffStatusController({
        today: toIsoDate(new Date()),
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
        },
    });

    const close = () => {
        onOpenChange(false);
        formik.resetForm();
    };

    return (
        <Dialog
            open={open}
            onOpenChange={next => {
                if (isLoading) return;
                if (next) onOpenChange(true);
                else close();
            }}
        >
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{copy.title}</DialogTitle>
                    <DialogDescription>{copy.description}</DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <SelectField
                        label={copy.reasonLabel}
                        placeholder="Select a reason"
                        required
                        options={copy.reasons.map(reason => ({
                            value: reason,
                            label: reason,
                        }))}
                        field={formik.getFieldProps("reason")}
                        meta={formik.getFieldMeta("reason")}
                        helpers={formik.getFieldHelpers("reason")}
                    />
                    <TextareaField
                        label="Additional Details"
                        placeholder="Add any details the team should know"
                        rows={3}
                        maxLength={STATUS_DETAILS_MAX}
                        field={formik.getFieldProps("details")}
                        meta={formik.getFieldMeta("details")}
                    />
                    <DateField
                        label="Effective Date"
                        required
                        field={formik.getFieldProps("effectiveDate")}
                        meta={formik.getFieldMeta("effectiveDate")}
                        helpers={formik.getFieldHelpers("effectiveDate")}
                    />
                    <CheckboxField
                        label={copy.notify}
                        field={formik.getFieldProps({
                            name: "notify",
                            type: "checkbox",
                        })}
                        meta={formik.getFieldMeta("notify")}
                    />
                    <DialogFooter className="grid grid-cols-2 pt-4 sm:grid">
                        <Button
                            variant="secondary"
                            size="lg"
                            disabled={isLoading}
                            onClick={close}
                        >
                            Cancel
                        </Button>
                        <SubmitButton
                            formik={formik}
                            loading={isLoading}
                            size="lg"
                            variant="destructive"
                        >
                            {copy.submit}
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
