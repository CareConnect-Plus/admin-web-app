"use client";

import * as React from "react";

import { DateField } from "@/components/form/date-field";
import { Form } from "@/components/form/form";
import { SelectField } from "@/components/form/select-field";
import { SubmitButton } from "@/components/form/submit-button";
import { TextField } from "@/components/form/text-field";
import { Avatar } from "@/components/ui/avatar";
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
    useStaffFormController,
    type StaffFormInput,
    type StaffFormValues,
} from "@/features/staff/hooks/useStaffFormController";
import {
    ROLE_KEYS,
    STAFF_PAY_BANDS,
    STAFF_ROLES,
} from "@/features/staff/stubs/catalog";
import { SUPERVISORS } from "@/features/staff/stubs/staff";
import { STAFF_TYPES_STUB } from "@/features/staff/stubs/staffTypes";

const ROLE_OPTIONS = ROLE_KEYS.map(role => ({
    value: role,
    label: STAFF_ROLES[role],
}));
// ASSUMED: an archived staff type is not offered for new assignments.
const TYPE_OPTIONS = STAFF_TYPES_STUB.filter(t => t.status === "ACTIVE").map(
    type => ({ value: type.id, label: type.name }),
);
const BAND_OPTIONS = STAFF_PAY_BANDS.map(band => ({
    value: band.id,
    label: band.name,
}));
const SUPERVISOR_OPTIONS = SUPERVISORS.map(person => ({
    value: person.id,
    label: person.fullName,
    icon: (
        <Avatar
            name={person.fullName}
            src={person.avatarUrl}
            size="xs"
            decorative
        />
    ),
}));

const COPY = {
    add: {
        title: "Add Staff",
        description:
            "Add staff members to your organization, manage their profiles, and send an invitation link to access the platform",
        submit: "Add Staff",
    },
    edit: {
        title: "Edit Staff",
        description:
            "Update this staff member’s details, role and employment information.",
        submit: "Save Changes",
    },
} as const;

/**
 * Add Staff and Edit staff (spec 0012). The fields below Role appear for
 * Supervisor and Carer. Closes itself once `onSave` resolves.
 */
export function StaffFormDialog({
    mode,
    open,
    onOpenChange,
    initialValues,
    onSave,
}: {
    mode: "add" | "edit";
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialValues?: StaffFormValues;
    onSave: (input: StaffFormInput) => Promise<void>;
}) {
    const copy = COPY[mode];
    const { formik, isLoading, showCareFields, showSupervisor } =
        useStaffFormController({
            initialValues,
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
                    <DialogTitle>{copy.title}</DialogTitle>
                    <DialogDescription>{copy.description}</DialogDescription>
                </DialogHeader>
                <Form formik={formik} className="flex flex-col gap-5">
                    <TextField
                        label="Fullname"
                        placeholder="Enter full name"
                        required
                        autoComplete="off"
                        field={formik.getFieldProps("fullName")}
                        meta={formik.getFieldMeta("fullName")}
                    />
                    <TextField
                        label="Email Address"
                        type="email"
                        placeholder="Enter email address"
                        required
                        autoComplete="off"
                        field={formik.getFieldProps("email")}
                        meta={formik.getFieldMeta("email")}
                    />
                    <SelectField
                        label="Role"
                        placeholder="Select role"
                        required
                        options={ROLE_OPTIONS}
                        field={formik.getFieldProps("role")}
                        meta={formik.getFieldMeta("role")}
                        helpers={formik.getFieldHelpers("role")}
                    />
                    {showCareFields && (
                        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                            <SelectField
                                label="Staff Type"
                                placeholder="Select staff type"
                                required
                                className={
                                    showSupervisor ? undefined : "sm:col-span-2"
                                }
                                options={TYPE_OPTIONS}
                                field={formik.getFieldProps("staffTypeId")}
                                meta={formik.getFieldMeta("staffTypeId")}
                                helpers={formik.getFieldHelpers("staffTypeId")}
                            />
                            {showSupervisor && (
                                <SelectField
                                    label="Assign Supervisor"
                                    placeholder="Select supervisor"
                                    required
                                    options={SUPERVISOR_OPTIONS}
                                    field={formik.getFieldProps("supervisorId")}
                                    meta={formik.getFieldMeta("supervisorId")}
                                    helpers={formik.getFieldHelpers(
                                        "supervisorId",
                                    )}
                                />
                            )}
                            <SelectField
                                label="Pay Band"
                                placeholder="Select pay band"
                                required
                                options={BAND_OPTIONS}
                                field={formik.getFieldProps("payBandId")}
                                meta={formik.getFieldMeta("payBandId")}
                                helpers={formik.getFieldHelpers("payBandId")}
                            />
                            <DateField
                                label="Employment Start Date"
                                placeholder="Select date"
                                required
                                field={formik.getFieldProps("startDate")}
                                meta={formik.getFieldMeta("startDate")}
                                helpers={formik.getFieldHelpers("startDate")}
                            />
                        </div>
                    )}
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
                            {copy.submit}
                        </SubmitButton>
                    </DialogFooter>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
