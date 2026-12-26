"use client";

import { Form } from "@/components/form/form";
import { RadioGroupField } from "@/components/form/radio-group-field";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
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
    REVIEW_NOTES_MAX,
    useScheduleReviewController,
    type ScheduleReviewInput,
} from "@/features/clinical/hooks/useScheduleReviewController";
import type { ClinicalPatient } from "@/features/clinical/stubs/people";
import {
    REVIEW_CYCLES,
    type ReviewCycle,
} from "@/features/clinical/stubs/reviews";

export const CYCLE_OPTIONS = (Object.keys(REVIEW_CYCLES) as ReviewCycle[]).map(
    cycle => ({ value: cycle, label: REVIEW_CYCLES[cycle].label }),
);

/**
 * Schedule Review: assign a review cycle and overdue alert to a patient.
 * Closes itself once `onSave` resolves.
 */
export function ScheduleReviewDialog({
    open,
    onOpenChange,
    patients,
    onSave,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** The patients who can be scheduled. */
    patients: readonly ClinicalPatient[];
    onSave: (input: ScheduleReviewInput) => Promise<void>;
}) {
    const { formik, isLoading } = useScheduleReviewController({
        onSave: async input => {
            await onSave(input);
            onOpenChange(false);
            formik.resetForm();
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
                    <DialogTitle>Schedule Review</DialogTitle>
                    <DialogDescription>
                        Assign a review cycle and due date to a patient.
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-6">
                    <SelectField
                        label="Patient"
                        placeholder="Select patient"
                        required
                        options={patients.map(p => ({
                            value: p.id,
                            label: p.name,
                        }))}
                        field={formik.getFieldProps("patientId")}
                        meta={formik.getFieldMeta("patientId")}
                        helpers={formik.getFieldHelpers("patientId")}
                    />
                    <RadioGroupField
                        label="Review Cycle"
                        required
                        columns={2}
                        options={CYCLE_OPTIONS}
                        field={formik.getFieldProps("cycle")}
                        meta={formik.getFieldMeta("cycle")}
                        helpers={formik.getFieldHelpers("cycle")}
                    />
                    <TextField
                        label="Overdue Alert Threshold"
                        placeholder="Enter overdue alert threshold"
                        inputMode="numeric"
                        suffix="days past due date"
                        required
                        field={formik.getFieldProps("overdueDays")}
                        meta={formik.getFieldMeta("overdueDays")}
                    />
                    <TextareaField
                        label="Notes (Optional)"
                        placeholder="Add any relevant note…"
                        maxLength={REVIEW_NOTES_MAX}
                        field={formik.getFieldProps("notes")}
                        meta={formik.getFieldMeta("notes")}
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
                            Schedule Review
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
