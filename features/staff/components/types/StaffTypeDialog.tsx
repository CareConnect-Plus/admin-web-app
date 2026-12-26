"use client";

import { CheckboxGroupField } from "@/components/form/checkbox-group-field";
import { Form } from "@/components/form/form";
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
    STAFF_TYPE_LIMITS,
    useStaffTypeController,
    type StaffTypeInput,
    type StaffTypeValues,
} from "@/features/staff/hooks/useStaffTypeController";
import {
    COMPETENCY_CATALOG,
    STAFF_PAY_BANDS,
} from "@/features/staff/stubs/catalog";
import { formatMoney } from "@/lib/format";

const BAND_OPTIONS = STAFF_PAY_BANDS.map(band => ({
    value: band.id,
    label: `${band.name} · ${formatMoney(band.hourlyRate)}/hr`,
}));
const COMPETENCY_OPTIONS = COMPETENCY_CATALOG.map(item => ({
    value: item.id,
    label: item.name,
}));

/** Create Staff Type and Edit Staff Type (spec 0012). Closes once `onSave` resolves. */
export function StaffTypeDialog({
    mode,
    open,
    onOpenChange,
    initialValues,
    takenNames,
    onSave,
}: {
    mode: "create" | "edit";
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialValues?: StaffTypeValues;
    takenNames: readonly string[];
    onSave: (input: StaffTypeInput) => Promise<void>;
}) {
    const { formik, isLoading } = useStaffTypeController({
        initialValues,
        takenNames,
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
            <DialogContent className="sm:max-w-[614px]">
                <DialogHeader>
                    <DialogTitle>
                        {mode === "create"
                            ? "Create Staff Type"
                            : "Edit Staff Type"}
                    </DialogTitle>
                    <DialogDescription>
                        Define a staff category, link applicable pay bands, and
                        specify the required competencies and certifications.
                    </DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-6">
                    <TextField
                        label="Staff Type Name"
                        placeholder="e.g. Senior Carer"
                        required
                        autoComplete="off"
                        maxLength={STAFF_TYPE_LIMITS.name}
                        field={formik.getFieldProps("name")}
                        meta={formik.getFieldMeta("name")}
                    />
                    <TextareaField
                        label="Description"
                        placeholder="Describe what this staff type does"
                        required
                        rows={3}
                        maxLength={STAFF_TYPE_LIMITS.description}
                        field={formik.getFieldProps("description")}
                        meta={formik.getFieldMeta("description")}
                    />
                    <CheckboxGroupField
                        label="Linked Pay Band"
                        required
                        columns={2}
                        options={BAND_OPTIONS}
                        field={formik.getFieldProps("payBandIds")}
                        meta={formik.getFieldMeta("payBandIds")}
                        helpers={formik.getFieldHelpers("payBandIds")}
                    />
                    <CheckboxGroupField
                        label="Required Competencies & Certifications"
                        required
                        columns={3}
                        options={COMPETENCY_OPTIONS}
                        field={formik.getFieldProps("competencyIds")}
                        meta={formik.getFieldMeta("competencyIds")}
                        helpers={formik.getFieldHelpers("competencyIds")}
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
                        >
                            {mode === "create"
                                ? "Create Staff Type"
                                : "Save Changes"}
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
